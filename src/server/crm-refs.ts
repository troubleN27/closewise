import "server-only";
import { and, eq, inArray, sql, type AnyColumn, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { companies, contacts, deals, member, stages, tasks, user } from "@/db/schema";
import { ActionError, type WorkspaceContext } from "@/lib/access";
import type { FieldChange } from "@/lib/changes";

/**
 * Checks of related IDs coming from forms (SPEC §4.1): each must belong to the current workspace.
 * They throw ActionError codes that the UI translates.
 */

export async function assertMember(ctx: WorkspaceContext, userId: string | null) {
  if (!userId) return;
  const [row] = await db
    .select({ id: member.id })
    .from(member)
    .where(and(eq(member.organizationId, ctx.organizationId), eq(member.userId, userId)))
    .limit(1);
  if (!row) throw new ActionError("INVALID_OWNER");
}

export async function assertCompany(ctx: WorkspaceContext, companyId: string | null) {
  if (!companyId) return;
  const [row] = await db
    .select({ id: companies.id })
    .from(companies)
    .where(and(eq(companies.organizationId, ctx.organizationId), eq(companies.id, companyId)))
    .limit(1);
  if (!row) throw new ActionError("INVALID_COMPANY");
}

export async function assertContact(ctx: WorkspaceContext, contactId: string | null) {
  if (!contactId) return;
  if (!(await recordExists(ctx, "contact", contactId))) throw new ActionError("INVALID_CONTACT");
}

export async function assertDeal(ctx: WorkspaceContext, dealId: string | null) {
  if (!dealId) return;
  if (!(await recordExists(ctx, "deal", dealId))) throw new ActionError("INVALID_DEAL");
}

/** The stage, checked to belong to the workspace (and to `pipelineId` when given). */
export async function findStage(ctx: WorkspaceContext, stageId: string, pipelineId?: string) {
  const [row] = await db
    .select({ id: stages.id, name: stages.name, pipelineId: stages.pipelineId, probability: stages.probability })
    .from(stages)
    .where(and(eq(stages.organizationId, ctx.organizationId), eq(stages.id, stageId)))
    .limit(1);
  if (!row || (pipelineId && row.pipelineId !== pipelineId)) throw new ActionError("INVALID_STAGE");
  return row;
}

/** Whether a contact, company or deal with this id exists in the workspace. */
export async function recordExists(ctx: WorkspaceContext, entityType: "contact" | "company" | "deal", id: string) {
  const table = entityType === "contact" ? contacts : entityType === "company" ? companies : deals;
  const [row] = await db
    .select({ id: table.id })
    .from(table)
    .where(and(eq(table.organizationId, ctx.organizationId), eq(table.id, id)))
    .limit(1);
  return Boolean(row);
}

/** IDs among `ids` that belong to the workspace (foreign IDs are silently ignored). */
export async function ownIds(
  ctx: WorkspaceContext,
  table: typeof contacts | typeof companies | typeof deals | typeof tasks,
  ids: string[],
) {
  const rows = await db
    .select({ id: table.id })
    .from(table)
    .where(and(eq(table.organizationId, ctx.organizationId), inArray(table.id, ids)));
  return rows.map((row) => row.id);
}

/** Validates Server Action input with a zod schema; failures become a VALIDATION error. */
export function parseInput<T>(
  schema: { safeParse: (value: unknown) => { success: true; data: T } | { success: false } },
  input: unknown,
): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new ActionError("VALIDATION");
  return parsed.data;
}

/** Display names for user, company, contact and deal IDs, so feed entries stay readable after renames or removals. */
export async function displayNames(
  ctx: WorkspaceContext,
  ids: { users?: (string | null)[]; companies?: (string | null)[]; contacts?: (string | null)[]; deals?: (string | null)[] },
) {
  const unique = (list?: (string | null)[]) => [...new Set((list ?? []).filter((id): id is string => Boolean(id)))];
  const userIds = unique(ids.users);
  const companyIds = unique(ids.companies);
  const contactIds = unique(ids.contacts);
  const dealIds = unique(ids.deals);
  const org = ctx.organizationId;
  const [users, companyRows, contactRows, dealRows] = await Promise.all([
    userIds.length
      ? db
          .select({ id: user.id, name: user.name })
          .from(user)
          .innerJoin(member, and(eq(member.userId, user.id), eq(member.organizationId, org)))
          .where(inArray(user.id, userIds))
      : [],
    companyIds.length
      ? db
          .select({ id: companies.id, name: companies.name })
          .from(companies)
          .where(and(eq(companies.organizationId, org), inArray(companies.id, companyIds)))
      : [],
    contactIds.length
      ? db
          .select({ id: contacts.id, name: sql<string>`trim(${contacts.firstName} || ' ' || coalesce(${contacts.lastName}, ''))` })
          .from(contacts)
          .where(and(eq(contacts.organizationId, org), inArray(contacts.id, contactIds)))
      : [],
    dealIds.length
      ? db
          .select({ id: deals.id, name: deals.title })
          .from(deals)
          .where(and(eq(deals.organizationId, org), inArray(deals.id, dealIds)))
      : [],
  ]);
  const names = new Map<string, string>();
  for (const row of [...users, ...companyRows, ...contactRows, ...dealRows]) names.set(row.id, row.name);
  return (id: string | null) => (id ? (names.get(id) ?? null) : null);
}

/** `ILIKE` pattern with user input escaped. */
export function likePattern(value: string, mode: "contains" | "prefix" = "contains") {
  const escaped = value.replace(/[\\%_]/g, (char) => `\\${char}`);
  return mode === "prefix" ? `${escaped}%` : `%${escaped}%`;
}

/** `created_at` within [from, to] (whole days, UTC). */
export function createdBetween(column: AnyColumn, from?: string, to?: string) {
  const conditions: SQL[] = [];
  if (from) conditions.push(sql`${column} >= ${from}::date`);
  if (to) conditions.push(sql`${column} < (${to}::date + interval '1 day')`);
  return conditions;
}

/** Reference fields whose IDs are stored in the feed as names: field → feed label. */
const REFERENCE_FIELDS = {
  ownerId: { label: "owner", kind: "users" },
  assigneeId: { label: "assignee", kind: "users" },
  companyId: { label: "company", kind: "companies" },
  contactId: { label: "contact", kind: "contacts" },
  dealId: { label: "deal", kind: "deals" },
} as const;

/** Replaces owner, assignee, company, contact and deal IDs in changes with their names. */
export async function readableChanges(ctx: WorkspaceContext, changes: FieldChange[]): Promise<FieldChange[]> {
  const ids: Record<"users" | "companies" | "contacts" | "deals", (string | null)[]> = {
    users: [],
    companies: [],
    contacts: [],
    deals: [],
  };
  for (const change of changes) {
    const ref = REFERENCE_FIELDS[change.field as keyof typeof REFERENCE_FIELDS];
    if (ref) ids[ref.kind].push(change.from as string | null, change.to as string | null);
  }
  const name = await displayNames(ctx, ids);
  return changes.map((change) => {
    const ref = REFERENCE_FIELDS[change.field as keyof typeof REFERENCE_FIELDS];
    if (!ref) return change;
    return { field: ref.label, from: name(change.from as string | null), to: name(change.to as string | null) };
  });
}
