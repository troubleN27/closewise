"use server";

import { and, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { companies, contacts } from "@/db/schema";
import { ActionError, assertNotGuest, workspaceAction, type WorkspaceContext } from "@/lib/access";
import { recordActivity } from "@/lib/activity";
import {
  COMPANY_IMPORT_FIELDS,
  CONTACT_IMPORT_FIELDS,
  IMPORT_BATCH_SIZE,
  parseCompanySize,
  parseSource,
  splitTags,
  type ImportReport,
  type ImportRowError,
  type ImportValues,
} from "@/lib/csv/import";
import { companySchema, contactSchema, normalizePhone, type CompanyData, type ContactData } from "@/lib/validations/crm";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const MAX_CELL = 5000;
const cell = z.string().max(MAX_CELL).optional();
const rowSchema = <F extends readonly string[]>(fields: F) =>
  z.object({
    line: z.number().int().min(2).max(1_000_000),
    values: z.object(Object.fromEntries(fields.map((field) => [field, cell])) as Record<F[number], typeof cell>),
  });

const batchSchema = z.discriminatedUnion("entity", [
  z.object({ entity: z.literal("contacts"), rows: z.array(rowSchema(CONTACT_IMPORT_FIELDS)).min(1).max(IMPORT_BATCH_SIZE) }),
  z.object({ entity: z.literal("companies"), rows: z.array(rowSchema(COMPANY_IMPORT_FIELDS)).min(1).max(IMPORT_BATCH_SIZE) }),
]);

type Row = { line: number; values: ImportValues };

/** The first zod issue as a `validation.*` key (the UI translates it). */
function firstIssue(error: z.ZodError): string {
  const message = error.issues[0]?.message;
  return message && /^[a-zA-Z]+$/.test(message) ? message : "invalid";
}

const lowerName = (column: typeof companies.name) => sql<string>`lower(${column})`;

/**
 * Imports one batch of mapped CSV rows (SPEC §6.6): Pro only, admins and the owner. Rows are
 * validated with the same schemas as the forms; duplicates are skipped; the batch is one transaction.
 */
export async function importBatch(slug: string, input: unknown) {
  return workspaceAction(slug, { action: "csv.import" }, async (ctx): Promise<ImportReport> => {
    assertNotGuest(ctx);
    if (!ctx.limits.csvImport) throw new ActionError("PRO_REQUIRED");
    const parsed = batchSchema.safeParse(input);
    if (!parsed.success) throw new ActionError("VALIDATION");
    // No revalidatePath here: the wizard refreshes the page when its report is closed, so a list
    // that stops being empty mid-import does not unmount the dialog.
    return parsed.data.entity === "contacts"
      ? importContacts(ctx, parsed.data.rows)
      : importCompanies(ctx, parsed.data.rows);
  });
}

async function importContacts(ctx: WorkspaceContext, rows: Row[]): Promise<ImportReport> {
  const errors: ImportRowError[] = [];
  const valid: { line: number; data: ContactData; company: string | null }[] = [];
  for (const row of rows) {
    const result = contactSchema.safeParse({
      firstName: row.values.firstName ?? "",
      lastName: row.values.lastName,
      email: row.values.email,
      phone: row.values.phone,
      position: row.values.position,
      companyId: null,
      source: parseSource(row.values.source),
      tags: splitTags(row.values.tags),
      ownerId: ctx.userId,
      notes: row.values.notes,
    });
    if (!result.success) {
      errors.push({ line: row.line, reason: firstIssue(result.error) });
      continue;
    }
    const company = row.values.company?.trim().slice(0, 120) || null;
    valid.push({ line: row.line, data: result.data, company });
  }

  // Duplicates: same email (case-insensitive) or normalized phone — in the workspace or earlier in the file.
  const emails = [...new Set(valid.map((row) => row.data.email).filter((v): v is string => Boolean(v)))];
  const phones = [...new Set(valid.map((row) => normalizePhone(row.data.phone)).filter((v): v is string => Boolean(v)))];
  const matches: SQL[] = [];
  if (emails.length) matches.push(inArray(sql`lower(${contacts.email})`, emails));
  if (phones.length) matches.push(inArray(sql`regexp_replace(coalesce(${contacts.phone}, ''), '\\D', '', 'g')`, phones));
  const existing = matches.length
    ? await db
        .select({ email: contacts.email, phone: contacts.phone })
        .from(contacts)
        .where(and(eq(contacts.organizationId, ctx.organizationId), or(...matches)))
    : [];
  const seenEmails = new Set(existing.map((row) => row.email?.toLowerCase()).filter(Boolean));
  const seenPhones = new Set(existing.map((row) => normalizePhone(row.phone)).filter(Boolean));

  let duplicates = 0;
  const toCreate: typeof valid = [];
  for (const row of valid) {
    const email = row.data.email?.toLowerCase() ?? null;
    const phone = normalizePhone(row.data.phone);
    if ((email && seenEmails.has(email)) || (phone && seenPhones.has(phone))) {
      duplicates += 1;
      continue;
    }
    if (email) seenEmails.add(email);
    if (phone) seenPhones.add(phone);
    toCreate.push(row);
  }
  if (toCreate.length === 0) return { created: 0, duplicates, companiesCreated: 0, errors };

  return db.transaction(async (tx) => {
    const { ids: companyIds, created: companiesCreated } = await resolveCompanies(
      tx,
      ctx,
      toCreate.map((row) => row.company).filter((name): name is string => Boolean(name)),
    );
    const inserted = await tx
      .insert(contacts)
      .values(
        toCreate.map((row) => ({
          ...row.data,
          companyId: row.company ? (companyIds.get(row.company.toLowerCase()) ?? null) : null,
          organizationId: ctx.organizationId,
          createdBy: ctx.userId,
        })),
      )
      .returning({ id: contacts.id });
    await recordActivity(
      tx,
      ctx,
      inserted.map((row) => ({ entityType: "contact" as const, entityId: row.id, action: "created" as const, meta: { source: "import" } })),
    );
    return { created: inserted.length, duplicates, companiesCreated, errors };
  });
}

/** Companies by name (case-insensitive) for imported contacts; missing ones are created. */
async function resolveCompanies(tx: Tx, ctx: WorkspaceContext, names: string[]) {
  const byLower = new Map<string, string>();
  for (const name of names) if (!byLower.has(name.toLowerCase())) byLower.set(name.toLowerCase(), name);
  const ids = new Map<string, string>();
  if (byLower.size === 0) return { ids, created: 0 };

  const found = await tx
    .select({ id: companies.id, name: lowerName(companies.name) })
    .from(companies)
    .where(and(eq(companies.organizationId, ctx.organizationId), inArray(lowerName(companies.name), [...byLower.keys()])));
  for (const row of found) if (!ids.has(row.name)) ids.set(row.name, row.id);

  const missing = [...byLower.entries()].filter(([lower]) => !ids.has(lower));
  if (missing.length > 0) {
    const created = await tx
      .insert(companies)
      .values(missing.map(([, name]) => ({ name, ownerId: ctx.userId, organizationId: ctx.organizationId, createdBy: ctx.userId })))
      .returning({ id: companies.id, name: companies.name });
    for (const row of created) ids.set(row.name.toLowerCase(), row.id);
    await recordActivity(
      tx,
      ctx,
      created.map((row) => ({ entityType: "company" as const, entityId: row.id, action: "created" as const, meta: { source: "import" } })),
    );
  }
  return { ids, created: missing.length };
}

async function importCompanies(ctx: WorkspaceContext, rows: Row[]): Promise<ImportReport> {
  const errors: ImportRowError[] = [];
  const valid: { line: number; data: CompanyData }[] = [];
  for (const row of rows) {
    const result = companySchema.safeParse({
      name: row.values.name ?? "",
      website: row.values.website,
      industry: row.values.industry,
      size: parseCompanySize(row.values.size),
      address: row.values.address,
      ownerId: ctx.userId,
      notes: row.values.notes,
    });
    if (result.success) valid.push({ line: row.line, data: result.data });
    else errors.push({ line: row.line, reason: firstIssue(result.error) });
  }

  // Duplicates: the same name (case-insensitive) in the workspace or earlier in the file.
  const names = [...new Set(valid.map((row) => row.data.name.toLowerCase()))];
  const existing = names.length
    ? await db
        .select({ name: lowerName(companies.name) })
        .from(companies)
        .where(and(eq(companies.organizationId, ctx.organizationId), inArray(lowerName(companies.name), names)))
    : [];
  const seen = new Set(existing.map((row) => row.name));
  let duplicates = 0;
  const toCreate: CompanyData[] = [];
  for (const row of valid) {
    const key = row.data.name.toLowerCase();
    if (seen.has(key)) {
      duplicates += 1;
      continue;
    }
    seen.add(key);
    toCreate.push(row.data);
  }
  if (toCreate.length === 0) return { created: 0, duplicates, companiesCreated: 0, errors };

  return db.transaction(async (tx) => {
    const inserted = await tx
      .insert(companies)
      .values(toCreate.map((data) => ({ ...data, organizationId: ctx.organizationId, createdBy: ctx.userId })))
      .returning({ id: companies.id });
    await recordActivity(
      tx,
      ctx,
      inserted.map((row) => ({ entityType: "company" as const, entityId: row.id, action: "created" as const, meta: { source: "import" } })),
    );
    return { created: inserted.length, duplicates, companiesCreated: 0, errors };
  });
}
