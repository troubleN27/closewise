import "server-only";
import { and, asc, count, desc, eq, ilike, ne, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { companies, contacts, user } from "@/db/schema";
import type { WorkspaceContext } from "@/lib/access";
import { PAGE_SIZE } from "@/lib/crm-constants";
import type { ContactFilters } from "@/lib/crm-filters";
import { normalizePhone } from "@/lib/validations/crm";
import { createdBetween, likePattern } from "@/server/crm-refs";

const owner = alias(user, "owner");

const fullName = sql<string>`trim(${contacts.firstName} || ' ' || coalesce(${contacts.lastName}, ''))`;

function contactConditions(ctx: WorkspaceContext, filters: Omit<ContactFilters, "sort" | "dir" | "page">) {
  const conditions: SQL[] = [eq(contacts.organizationId, ctx.organizationId)];
  if (filters.q) {
    const pattern = likePattern(filters.q);
    conditions.push(
      or(
        ilike(fullName, pattern),
        ilike(contacts.email, pattern),
        ilike(contacts.phone, pattern),
        ilike(contacts.position, pattern),
      )!,
    );
  }
  if (filters.owner) conditions.push(eq(contacts.ownerId, filters.owner));
  if (filters.tag) conditions.push(sql`${contacts.tags} @> array[${filters.tag}]::text[]`);
  if (filters.source) conditions.push(eq(contacts.source, filters.source));
  if (filters.company) conditions.push(eq(contacts.companyId, filters.company));
  conditions.push(...createdBetween(contacts.createdAt, filters.from, filters.to));
  return and(...conditions)!;
}

function contactOrder(filters: Pick<ContactFilters, "sort" | "dir">) {
  const direction = filters.dir === "asc" ? asc : desc;
  const nulls = (expr: SQL) => sql`${expr} ${sql.raw(filters.dir === "asc" ? "asc" : "desc")} nulls last`;
  switch (filters.sort) {
    case "name":
      return [direction(sql`lower(${fullName})`)];
    case "email":
      return [nulls(sql`lower(${contacts.email})`)];
    case "company":
      return [nulls(sql`lower(${companies.name})`)];
    case "owner":
      return [nulls(sql`lower(${owner.name})`)];
    default:
      return [direction(contacts.createdAt)];
  }
}

const listColumns = {
  id: contacts.id,
  firstName: contacts.firstName,
  lastName: contacts.lastName,
  email: contacts.email,
  phone: contacts.phone,
  position: contacts.position,
  source: contacts.source,
  tags: contacts.tags,
  companyId: contacts.companyId,
  companyName: companies.name,
  ownerId: contacts.ownerId,
  ownerName: owner.name,
  createdAt: contacts.createdAt,
};

function selectContacts(ctx: WorkspaceContext, filters: ContactFilters) {
  return db
    .select(listColumns)
    .from(contacts)
    .leftJoin(companies, and(eq(companies.id, contacts.companyId), eq(companies.organizationId, ctx.organizationId)))
    .leftJoin(owner, eq(owner.id, contacts.ownerId))
    .where(contactConditions(ctx, filters))
    .orderBy(...contactOrder(filters), desc(contacts.id));
}

/** One page of the contacts table with the total for pagination. */
export async function listContacts(ctx: WorkspaceContext, filters: ContactFilters) {
  const [rows, [{ total }]] = await Promise.all([
    selectContacts(ctx, filters).limit(PAGE_SIZE).offset((filters.page - 1) * PAGE_SIZE),
    db.select({ total: count() }).from(contacts).where(contactConditions(ctx, filters)),
  ]);
  return { rows, total };
}
export type ContactRow = Awaited<ReturnType<typeof listContacts>>["rows"][number];

/** Every contact matching the filters (CSV export). */
export async function exportContacts(ctx: WorkspaceContext, filters: ContactFilters, limit = 20_000) {
  return selectContacts(ctx, filters).limit(limit);
}

/** Whether the workspace has any contacts at all (empty state vs. "nothing found"). */
export async function hasContacts(ctx: WorkspaceContext) {
  const [row] = await db
    .select({ id: contacts.id })
    .from(contacts)
    .where(eq(contacts.organizationId, ctx.organizationId))
    .limit(1);
  return Boolean(row);
}

export async function getContact(ctx: WorkspaceContext, id: string) {
  const [row] = await db
    .select({
      ...listColumns,
      notes: contacts.notes,
      updatedAt: contacts.updatedAt,
    })
    .from(contacts)
    .leftJoin(companies, and(eq(companies.id, contacts.companyId), eq(companies.organizationId, ctx.organizationId)))
    .leftJoin(owner, eq(owner.id, contacts.ownerId))
    .where(and(eq(contacts.organizationId, ctx.organizationId), eq(contacts.id, id)))
    .limit(1);
  return row ?? null;
}
export type ContactDetails = NonNullable<Awaited<ReturnType<typeof getContact>>>;

/** Contacts of one company (company card). */
export async function listCompanyContacts(ctx: WorkspaceContext, companyId: string) {
  return db
    .select({
      id: contacts.id,
      firstName: contacts.firstName,
      lastName: contacts.lastName,
      email: contacts.email,
      phone: contacts.phone,
      position: contacts.position,
    })
    .from(contacts)
    .where(and(eq(contacts.organizationId, ctx.organizationId), eq(contacts.companyId, companyId)))
    .orderBy(asc(sql`lower(${fullName})`))
    .limit(200);
}

/** Tags used in the workspace, for the tag filter. */
export async function listContactTags(ctx: WorkspaceContext) {
  const rows = await db.execute<{ tag: string }>(
    sql`select distinct unnest(${contacts.tags}) as tag from ${contacts}
        where ${contacts.organizationId} = ${ctx.organizationId}
        order by tag limit 200`,
  );
  return rows.rows.map((row) => row.tag);
}

export type DuplicateContact = { id: string; name: string; matchedBy: "email" | "phone" };

/**
 * A contact with the same email (case-insensitive) or the same normalized phone
 * in this workspace (SPEC §6.2), excluding `excludeId` when editing.
 */
export async function findDuplicateContact(
  ctx: WorkspaceContext,
  data: { email: string | null; phone: string | null },
  excludeId?: string,
): Promise<DuplicateContact | null> {
  const phone = normalizePhone(data.phone);
  const matches: SQL[] = [];
  if (data.email) matches.push(sql`lower(${contacts.email}) = ${data.email.toLowerCase()}`);
  if (phone) matches.push(sql`regexp_replace(coalesce(${contacts.phone}, ''), '\\D', '', 'g') = ${phone}`);
  if (matches.length === 0) return null;

  const conditions: SQL[] = [eq(contacts.organizationId, ctx.organizationId), or(...matches)!];
  if (excludeId) conditions.push(ne(contacts.id, excludeId));

  const [row] = await db
    .select({ id: contacts.id, name: fullName, email: contacts.email })
    .from(contacts)
    .where(and(...conditions))
    .limit(1);
  if (!row) return null;
  const byEmail = Boolean(data.email && row.email?.toLowerCase() === data.email.toLowerCase());
  return { id: row.id, name: row.name, matchedBy: byEmail ? "email" : "phone" };
}

export type ContactOption = { id: string; name: string; companyId: string | null; companyName: string | null };

/** Contacts for pickers (deal and task forms), with their company to prefill it. */
export async function searchContactOptions(ctx: WorkspaceContext, query: string, limit = 20): Promise<ContactOption[]> {
  const q = query.trim().slice(0, 100);
  return db
    .select({ id: contacts.id, name: fullName, companyId: contacts.companyId, companyName: companies.name })
    .from(contacts)
    .leftJoin(companies, and(eq(companies.id, contacts.companyId), eq(companies.organizationId, ctx.organizationId)))
    .where(
      and(
        eq(contacts.organizationId, ctx.organizationId),
        q ? or(ilike(fullName, likePattern(q)), ilike(contacts.email, likePattern(q))) : undefined,
      ),
    )
    .orderBy(
      q ? sql`case when ${fullName} ilike ${likePattern(q, "prefix")} then 0 else 1 end` : sql`1`,
      asc(sql`lower(${fullName})`),
    )
    .limit(limit);
}

export async function getContactOption(ctx: WorkspaceContext, id: string | undefined): Promise<ContactOption | null> {
  if (!id) return null;
  const [row] = await searchContactOptionsById(ctx, id);
  return row ?? null;
}

function searchContactOptionsById(ctx: WorkspaceContext, id: string) {
  return db
    .select({ id: contacts.id, name: fullName, companyId: contacts.companyId, companyName: companies.name })
    .from(contacts)
    .leftJoin(companies, and(eq(companies.id, contacts.companyId), eq(companies.organizationId, ctx.organizationId)))
    .where(and(eq(contacts.organizationId, ctx.organizationId), eq(contacts.id, id)))
    .limit(1);
}
