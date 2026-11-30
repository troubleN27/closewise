import "server-only";
import { and, asc, count, desc, eq, isNotNull, isNull, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { companies, contacts, deals, tasks, user } from "@/db/schema";
import type { WorkspaceContext } from "@/lib/access";
import { PAGE_SIZE } from "@/lib/crm-constants";
import type { TaskFilters } from "@/lib/crm-filters";

const assignee = alias(user, "assignee");

const taskColumns = {
  id: tasks.id,
  title: tasks.title,
  type: tasks.type,
  dueAt: tasks.dueAt,
  completedAt: tasks.completedAt,
  description: tasks.description,
  assigneeId: tasks.assigneeId,
  assigneeName: assignee.name,
  createdBy: tasks.createdBy,
  dealId: tasks.dealId,
  dealTitle: deals.title,
  contactId: tasks.contactId,
  contactName: sql<string | null>`trim(${contacts.firstName} || ' ' || coalesce(${contacts.lastName}, ''))`,
  companyId: tasks.companyId,
  companyName: companies.name,
};

function selectTasks(ctx: WorkspaceContext, where: SQL) {
  const org = ctx.organizationId;
  return db
    .select(taskColumns)
    .from(tasks)
    .leftJoin(assignee, eq(assignee.id, tasks.assigneeId))
    .leftJoin(deals, and(eq(deals.id, tasks.dealId), eq(deals.organizationId, org)))
    .leftJoin(contacts, and(eq(contacts.id, tasks.contactId), eq(contacts.organizationId, org)))
    .leftJoin(companies, and(eq(companies.id, tasks.companyId), eq(companies.organizationId, org)))
    .where(where);
}

function filterConditions(ctx: WorkspaceContext, filters: Pick<TaskFilters, "assignee" | "type">) {
  const conditions: (SQL | undefined)[] = [eq(tasks.organizationId, ctx.organizationId)];
  if (filters.assignee === "me") conditions.push(eq(tasks.assigneeId, ctx.userId));
  else if (filters.assignee !== "all") conditions.push(eq(tasks.assigneeId, filters.assignee));
  if (filters.type) conditions.push(eq(tasks.type, filters.type));
  return conditions;
}

export const OPEN_TASKS_LIMIT = 500;

/** Open tasks for "My tasks" (grouped by due date in the browser, SPEC §6.4). */
export async function listOpenTasks(ctx: WorkspaceContext, filters: Pick<TaskFilters, "assignee" | "type">) {
  const rows = await selectTasks(ctx, and(...filterConditions(ctx, filters), isNull(tasks.completedAt))!)
    .orderBy(sql`${tasks.dueAt} asc nulls last`, asc(tasks.createdAt))
    .limit(OPEN_TASKS_LIMIT + 1);
  return { rows: rows.slice(0, OPEN_TASKS_LIMIT), truncated: rows.length > OPEN_TASKS_LIMIT };
}

/** Completed tasks, latest first, one page at a time. */
export async function listCompletedTasks(ctx: WorkspaceContext, filters: TaskFilters) {
  const where = and(...filterConditions(ctx, filters), isNotNull(tasks.completedAt))!;
  const [rows, [{ total }]] = await Promise.all([
    selectTasks(ctx, where)
      .orderBy(desc(tasks.completedAt), desc(tasks.id))
      .limit(PAGE_SIZE)
      .offset((filters.page - 1) * PAGE_SIZE),
    db.select({ total: count() }).from(tasks).where(where),
  ]);
  return { rows, total };
}
export type TaskRow = Awaited<ReturnType<typeof listCompletedTasks>>["rows"][number];

export type TaskLink = { dealId: string } | { contactId: string } | { companyId: string };

function linkCondition(link: TaskLink) {
  if ("dealId" in link) return eq(tasks.dealId, link.dealId);
  if ("contactId" in link) return eq(tasks.contactId, link.contactId);
  return eq(tasks.companyId, link.companyId);
}

/** Tasks of a deal, contact or company card: open first (by due date), then completed. */
export async function listRecordTasks(ctx: WorkspaceContext, link: TaskLink) {
  return selectTasks(ctx, and(eq(tasks.organizationId, ctx.organizationId), linkCondition(link))!)
    .orderBy(sql`${tasks.completedAt} is not null`, sql`${tasks.dueAt} asc nulls last`, desc(tasks.completedAt), desc(tasks.createdAt))
    .limit(100);
}

export async function getTask(ctx: WorkspaceContext, id: string) {
  const [row] = await selectTasks(ctx, and(eq(tasks.organizationId, ctx.organizationId), eq(tasks.id, id))!).limit(1);
  return row ?? null;
}
