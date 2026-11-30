import "server-only";
import { and, asc, count, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { companies, contacts, deals, stages, tasks, user } from "@/db/schema";
import type { WorkspaceContext } from "@/lib/access";
import { PAGE_SIZE } from "@/lib/crm-constants";
import type { DealFilters } from "@/lib/crm-filters";
import { likePattern } from "@/server/crm-refs";

const owner = alias(user, "owner");

const contactName = sql<string | null>`trim(${contacts.firstName} || ' ' || coalesce(${contacts.lastName}, ''))`;

/** An open task of the deal is past due (red mark on the kanban card, PRD §8.3). */
const hasOverdueTask = sql<boolean>`exists (
  select 1 from ${tasks}
  where ${tasks.organizationId} = ${deals.organizationId}
    and ${tasks.dealId} = ${deals.id}
    and ${tasks.completedAt} is null
    and ${tasks.dueAt} < now()
)`;

const cardColumns = {
  id: deals.id,
  title: deals.title,
  amount: deals.amount,
  currency: deals.currency,
  stageId: deals.stageId,
  position: deals.position,
  contactId: deals.contactId,
  contactName,
  companyId: deals.companyId,
  companyName: companies.name,
  ownerId: deals.ownerId,
  ownerName: owner.name,
  ownerImage: owner.image,
  expectedCloseDate: deals.expectedCloseDate,
};

function searchCondition(q: string | undefined) {
  if (!q) return undefined;
  const pattern = likePattern(q);
  return or(ilike(deals.title, pattern), ilike(contactName, pattern), ilike(companies.name, pattern));
}

export const BOARD_LIMIT = 1000;

/** Open deals of a pipeline in board order (SPEC §6.3); closed deals are not on the board. */
export async function listBoard(ctx: WorkspaceContext, pipelineId: string, filters: Pick<DealFilters, "owner" | "q">) {
  const conditions: (SQL | undefined)[] = [
    eq(deals.organizationId, ctx.organizationId),
    eq(deals.pipelineId, pipelineId),
    eq(deals.status, "open"),
    filters.owner ? eq(deals.ownerId, filters.owner) : undefined,
    searchCondition(filters.q),
  ];
  const rows = await db
    .select({ ...cardColumns, overdue: hasOverdueTask })
    .from(deals)
    .leftJoin(contacts, and(eq(contacts.id, deals.contactId), eq(contacts.organizationId, ctx.organizationId)))
    .leftJoin(companies, and(eq(companies.id, deals.companyId), eq(companies.organizationId, ctx.organizationId)))
    .leftJoin(owner, eq(owner.id, deals.ownerId))
    .where(and(...conditions))
    .orderBy(asc(deals.position), asc(deals.createdAt), asc(deals.id))
    .limit(BOARD_LIMIT + 1);
  return {
    deals: rows.slice(0, BOARD_LIMIT).map((row) => ({ ...row, amount: Number(row.amount), position: Number(row.position) })),
    truncated: rows.length > BOARD_LIMIT,
  };
}
export type BoardDeal = Awaited<ReturnType<typeof listBoard>>["deals"][number];

function listConditions(ctx: WorkspaceContext, pipelineId: string, filters: DealFilters) {
  const status = filters.status ?? "open";
  const conditions: (SQL | undefined)[] = [
    eq(deals.organizationId, ctx.organizationId),
    eq(deals.pipelineId, pipelineId),
    status === "all" ? undefined : status === "closed" ? inArray(deals.status, ["won", "lost"]) : eq(deals.status, status),
    filters.owner ? eq(deals.ownerId, filters.owner) : undefined,
    filters.stage ? eq(deals.stageId, filters.stage) : undefined,
    filters.amountMin !== undefined ? sql`${deals.amount} >= ${filters.amountMin}` : undefined,
    filters.amountMax !== undefined ? sql`${deals.amount} <= ${filters.amountMax}` : undefined,
    filters.closeFrom ? sql`${deals.expectedCloseDate} >= ${filters.closeFrom}::date` : undefined,
    filters.closeTo ? sql`${deals.expectedCloseDate} <= ${filters.closeTo}::date` : undefined,
    searchCondition(filters.q),
  ];
  return and(...conditions)!;
}

function listOrder(filters: Pick<DealFilters, "sort" | "dir">) {
  const dir = sql.raw(filters.dir === "asc" ? "asc" : "desc");
  switch (filters.sort) {
    case "title":
      return [sql`lower(${deals.title}) ${dir}`];
    case "amount":
      return [sql`${deals.amount} ${dir}`];
    case "stage":
      return [sql`${stages.position} ${dir}`];
    case "closeDate":
      return [sql`${deals.expectedCloseDate} ${dir} nulls last`];
    case "owner":
      return [sql`lower(${owner.name}) ${dir} nulls last`];
    default:
      return [sql`${deals.createdAt} ${dir}`];
  }
}

const listColumns = {
  ...cardColumns,
  stageName: stages.name,
  status: deals.status,
  lostReason: deals.lostReason,
  closedAt: deals.closedAt,
  source: deals.source,
  createdAt: deals.createdAt,
};

function selectDeals(ctx: WorkspaceContext, pipelineId: string, filters: DealFilters) {
  return db
    .select(listColumns)
    .from(deals)
    .leftJoin(stages, and(eq(stages.id, deals.stageId), eq(stages.organizationId, ctx.organizationId)))
    .leftJoin(contacts, and(eq(contacts.id, deals.contactId), eq(contacts.organizationId, ctx.organizationId)))
    .leftJoin(companies, and(eq(companies.id, deals.companyId), eq(companies.organizationId, ctx.organizationId)))
    .leftJoin(owner, eq(owner.id, deals.ownerId))
    .where(listConditions(ctx, pipelineId, filters))
    .orderBy(...listOrder(filters), desc(deals.id));
}

/** One page of the deal list of a pipeline. */
export async function listDeals(ctx: WorkspaceContext, pipelineId: string, filters: DealFilters) {
  const [rows, [{ total }]] = await Promise.all([
    selectDeals(ctx, pipelineId, filters).limit(PAGE_SIZE).offset((filters.page - 1) * PAGE_SIZE),
    db
      .select({ total: count() })
      .from(deals)
      .leftJoin(contacts, and(eq(contacts.id, deals.contactId), eq(contacts.organizationId, ctx.organizationId)))
      .leftJoin(companies, and(eq(companies.id, deals.companyId), eq(companies.organizationId, ctx.organizationId)))
      .where(listConditions(ctx, pipelineId, filters)),
  ]);
  return { rows, total };
}
export type DealRow = Awaited<ReturnType<typeof listDeals>>["rows"][number];

/** Every deal matching the list filters (CSV export). */
export async function exportDeals(ctx: WorkspaceContext, pipelineId: string, filters: DealFilters, limit = 20_000) {
  return selectDeals(ctx, pipelineId, filters).limit(limit);
}

export async function hasDeals(ctx: WorkspaceContext) {
  const [row] = await db.select({ id: deals.id }).from(deals).where(eq(deals.organizationId, ctx.organizationId)).limit(1);
  return Boolean(row);
}

export async function getDeal(ctx: WorkspaceContext, id: string) {
  const [row] = await db
    .select({
      ...listColumns,
      pipelineId: deals.pipelineId,
      lostComment: deals.lostComment,
      notes: deals.notes,
      updatedAt: deals.updatedAt,
    })
    .from(deals)
    .leftJoin(stages, and(eq(stages.id, deals.stageId), eq(stages.organizationId, ctx.organizationId)))
    .leftJoin(contacts, and(eq(contacts.id, deals.contactId), eq(contacts.organizationId, ctx.organizationId)))
    .leftJoin(companies, and(eq(companies.id, deals.companyId), eq(companies.organizationId, ctx.organizationId)))
    .leftJoin(owner, eq(owner.id, deals.ownerId))
    .where(and(eq(deals.organizationId, ctx.organizationId), eq(deals.id, id)))
    .limit(1);
  return row ?? null;
}
export type DealDetails = NonNullable<Awaited<ReturnType<typeof getDeal>>>;

export type DealOption = {
  id: string;
  name: string;
  contactId: string | null;
  contactName: string | null;
  companyId: string | null;
  companyName: string | null;
};

/** Deals for pickers (task form): open first, title prefix matches first. */
export async function searchDealOptions(ctx: WorkspaceContext, query: string, limit = 20): Promise<DealOption[]> {
  const q = query.trim().slice(0, 100);
  return db
    .select({
      id: deals.id,
      name: deals.title,
      contactId: deals.contactId,
      contactName,
      companyId: deals.companyId,
      companyName: companies.name,
    })
    .from(deals)
    .leftJoin(contacts, and(eq(contacts.id, deals.contactId), eq(contacts.organizationId, ctx.organizationId)))
    .leftJoin(companies, and(eq(companies.id, deals.companyId), eq(companies.organizationId, ctx.organizationId)))
    .where(and(eq(deals.organizationId, ctx.organizationId), q ? ilike(deals.title, likePattern(q)) : undefined))
    .orderBy(
      sql`case when ${deals.status} = 'open' then 0 else 1 end`,
      q ? sql`case when ${deals.title} ilike ${likePattern(q, "prefix")} then 0 else 1 end` : sql`1`,
      desc(deals.createdAt),
    )
    .limit(limit);
}
