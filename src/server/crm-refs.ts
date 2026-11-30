import "server-only";
import { and, eq, inArray, sql, type AnyColumn, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { companies, contacts, deals, member, user } from "@/db/schema";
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
export async function ownIds(ctx: WorkspaceContext, table: typeof contacts | typeof companies, ids: string[]) {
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

/** Display names for user and company IDs, so feed entries stay readable after renames or removals. */
export async function displayNames(ctx: WorkspaceContext, ids: { users?: (string | null)[]; companies?: (string | null)[] }) {
  const userIds = [...new Set((ids.users ?? []).filter((id): id is string => Boolean(id)))];
  const companyIds = [...new Set((ids.companies ?? []).filter((id): id is string => Boolean(id)))];
  const [users, companyRows] = await Promise.all([
    userIds.length
      ? db
          .select({ id: user.id, name: user.name })
          .from(user)
          .innerJoin(member, and(eq(member.userId, user.id), eq(member.organizationId, ctx.organizationId)))
          .where(inArray(user.id, userIds))
      : [],
    companyIds.length
      ? db
          .select({ id: companies.id, name: companies.name })
          .from(companies)
          .where(and(eq(companies.organizationId, ctx.organizationId), inArray(companies.id, companyIds)))
      : [],
  ]);
  const names = new Map<string, string>();
  for (const row of [...users, ...companyRows]) names.set(row.id, row.name);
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

/** Replaces owner and company IDs in changes with their names. */
export async function readableChanges(
  ctx: WorkspaceContext,
  changes: FieldChange[],
): Promise<FieldChange[]> {
  const ids = (field: string) => changes.filter((c) => c.field === field).flatMap((c) => [c.from, c.to]) as (string | null)[];
  const name = await displayNames(ctx, { users: ids("ownerId"), companies: ids("companyId") });
  return changes.map((change) => {
    if (change.field === "ownerId") {
      return { field: "owner", from: name(change.from as string | null), to: name(change.to as string | null) };
    }
    if (change.field === "companyId") {
      return { field: "company", from: name(change.from as string | null), to: name(change.to as string | null) };
    }
    return change;
  });
}
