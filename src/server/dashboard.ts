import "server-only";
import { and, eq, gte, inArray, isNull, lt, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { activities, deals, stages, tasks } from "@/db/schema";
import type { WorkspaceContext } from "@/lib/access";
import type { DashboardFilters, DashboardPeriod } from "@/lib/crm-filters";
import {
  fillMonths,
  forecastMonths,
  periodRange,
  revenueMonths,
  stageConversion,
  todayRange,
  winRate,
  type ConversionDeal,
} from "@/lib/dashboard-calc";
import { listMemberOptions } from "@/server/members";
import { listPipelines, type PipelineWithStages } from "@/server/pipelines";

/**
 * Dashboard aggregates (SPEC §8). Every query is scoped to `ctx.organizationId`; `pipelineId`
 * and `ownerId` must already be validated as belonging to the workspace by the caller.
 * Sums only include deals in the workspace currency; counts include every deal.
 */
export type DashboardScope = {
  period: DashboardPeriod;
  timeZone: string;
  now: Date;
  /** Selected pipeline; undefined = all pipelines. */
  pipelineId?: string;
  ownerId?: string;
  /** Pipeline used for "by stage" and conversion (selected or default). */
  stagePipeline: PipelineWithStages;
  members: { userId: string; name: string }[];
};

/**
 * Builds the scope from URL filters: a pipeline or owner that is not the workspace's is ignored
 * (treated as "all"), so foreign ids never reach a query.
 */
export async function resolveDashboardScope(
  ctx: WorkspaceContext,
  filters: DashboardFilters,
  clock: { timeZone: string; now: Date },
) {
  const [pipelines, members] = await Promise.all([listPipelines(ctx), listMemberOptions(ctx)]);
  const selected = pipelines.find((pipeline) => pipeline.id === filters.pipeline);
  const stagePipeline = selected ?? pipelines.find((pipeline) => pipeline.isDefault) ?? pipelines[0];
  if (!stagePipeline) throw new Error("Workspace has no pipeline");
  const owner = members.find((member) => member.userId === filters.owner);
  const scope: DashboardScope = {
    period: filters.period,
    ...clock,
    pipelineId: selected?.id,
    ownerId: owner?.userId,
    stagePipeline,
    members,
  };
  return { scope, pipelines, members };
}

const num = (value: unknown) => Number(value ?? 0);
const count = (condition?: SQL) =>
  (condition ? sql`count(*) filter (where ${condition})` : sql`count(*)`).mapWith(Number);
const sumAmount = (condition: SQL) => sql`coalesce(sum(${deals.amount}) filter (where ${condition}), 0)`.mapWith(Number);

export async function getDashboard(ctx: WorkspaceContext, scope: DashboardScope) {
  const { now, timeZone } = scope;
  const period = periodRange(scope.period, now, timeZone);
  const today = todayRange(now, timeZone);
  const months = revenueMonths(now, timeZone);
  const forecast = forecastMonths(now, timeZone);

  const inCurrency = eq(deals.currency, ctx.currency);
  const otherCurrency = sql`${deals.currency} <> ${ctx.currency}`;
  const isOpen = eq(deals.status, "open");
  const isWon = eq(deals.status, "won");
  const isLost = eq(deals.status, "lost");
  const closedInPeriod = and(gte(deals.closedAt, period.start), lt(deals.closedAt, period.end))!;

  /** Workspace + pipeline + owner conditions shared by deal queries. */
  const dealScope = (pipelineId = scope.pipelineId) =>
    [
      eq(deals.organizationId, ctx.organizationId),
      pipelineId ? eq(deals.pipelineId, pipelineId) : undefined,
      scope.ownerId ? eq(deals.ownerId, scope.ownerId) : undefined,
    ] as (SQL | undefined)[];

  const boundsArray = sql`array[${sql.join(
    months.bounds.map((bound) => sql`${bound.toISOString()}`),
    sql`, `,
  )}]::timestamptz[]`;
  const revenueStart = months.bounds[0];
  const revenueEnd = months.bounds[months.bounds.length - 1];
  // Pro reports are computed only on Pro (SPEC §8): on Free the page shows a blurred sample instead.
  const pro = ctx.limits.advancedReports;
  const proOnly = <T,>(query: () => Promise<T[]>): Promise<T[]> => (pro ? query() : Promise.resolve([]));

  const [open, closed, taskCounts, byStage, revenueRows, revenueOther, lostRows, memberRows, forecastRow, cohort] =
    await Promise.all([
      db
        .select({ count: count(), amount: sumAmount(inCurrency), other: count(otherCurrency) })
        .from(deals)
        .where(and(...dealScope(), isOpen)),
      db
        .select({
          won: count(isWon),
          wonAmount: sumAmount(and(isWon, inCurrency)!),
          wonOther: count(and(isWon, otherCurrency)),
          lost: count(isLost),
          cycleDays: sql`avg(extract(epoch from (${deals.closedAt} - ${deals.createdAt})) / 86400) filter (where ${isWon})`.mapWith(
            (value) => (value === null ? null : Number(value)),
          ),
        })
        .from(deals)
        .where(and(...dealScope(), inArray(deals.status, ["won", "lost"]), closedInPeriod)),
      db
        .select({
          overdue: count(lt(tasks.dueAt, now)),
          today: count(and(gte(tasks.dueAt, now), lt(tasks.dueAt, today.end))),
        })
        .from(tasks)
        .where(
          and(
            eq(tasks.organizationId, ctx.organizationId),
            isNull(tasks.completedAt),
            scope.ownerId ? eq(tasks.assigneeId, scope.ownerId) : undefined,
          ),
        ),
      db
        .select({ stageId: deals.stageId, count: count(), amount: sumAmount(inCurrency), other: count(otherCurrency) })
        .from(deals)
        .where(and(...dealScope(scope.stagePipeline.id), isOpen))
        .groupBy(deals.stageId),
      proOnly(() => db
        .select({
          bucket: sql`width_bucket(${deals.closedAt}, ${boundsArray})`.mapWith(Number),
          amount: sql`sum(${deals.amount})`.mapWith(Number),
        })
        .from(deals)
        .where(and(...dealScope(), isWon, inCurrency, gte(deals.closedAt, revenueStart), lt(deals.closedAt, revenueEnd)))
        .groupBy(sql`1`)),
      proOnly(() => db
        .select({ count: count() })
        .from(deals)
        .where(and(...dealScope(), isWon, otherCurrency, gte(deals.closedAt, revenueStart), lt(deals.closedAt, revenueEnd)))),
      proOnly(() => db
        .select({ reason: deals.lostReason, count: count() })
        .from(deals)
        .where(and(...dealScope(), isLost, closedInPeriod))
        .groupBy(deals.lostReason)),
      proOnly(() => db
        .select({
          ownerId: deals.ownerId,
          won: count(and(isWon, closedInPeriod)),
          wonAmount: sumAmount(and(isWon, closedInPeriod, inCurrency)!),
          lost: count(and(isLost, closedInPeriod)),
          open: count(isOpen),
          openAmount: sumAmount(and(isOpen, inCurrency)!),
        })
        .from(deals)
        .where(and(...dealScope()))
        .groupBy(deals.ownerId)),
      proOnly(() => db
        .select({
          current: sql`coalesce(sum(${deals.amount} * ${stages.probability} / 100.0) filter (where ${inCurrency} and ${deals.expectedCloseDate} >= ${forecast[0].from} and ${deals.expectedCloseDate} < ${forecast[0].to}), 0)`.mapWith(Number),
          next: sql`coalesce(sum(${deals.amount} * ${stages.probability} / 100.0) filter (where ${inCurrency} and ${deals.expectedCloseDate} >= ${forecast[1].from} and ${deals.expectedCloseDate} < ${forecast[1].to}), 0)`.mapWith(Number),
          other: count(and(otherCurrency, gte(deals.expectedCloseDate, forecast[0].from), lt(deals.expectedCloseDate, forecast[1].to))),
        })
        .from(deals)
        .innerJoin(stages, and(eq(stages.id, deals.stageId), eq(stages.organizationId, ctx.organizationId)))
        .where(and(...dealScope(), isOpen))),
      pro ? conversionCohort(ctx, scope, period.start, period.end) : Promise.resolve([]),
    ]);

  const stageTotals = new Map(byStage.map((row) => [row.stageId, row]));
  const memberTotals = new Map(memberRows.map((row) => [row.ownerId, row]));
  const members = scope.ownerId ? scope.members.filter((member) => member.userId === scope.ownerId) : scope.members;

  return {
    pro,
    currency: ctx.currency,
    open: { count: num(open[0]?.count), amount: num(open[0]?.amount), otherCurrency: num(open[0]?.other) },
    won: {
      count: num(closed[0]?.won),
      amount: num(closed[0]?.wonAmount),
      otherCurrency: num(closed[0]?.wonOther),
    },
    tasks: { overdue: num(taskCounts[0]?.overdue), today: num(taskCounts[0]?.today) },
    stages: {
      pipeline: { id: scope.stagePipeline.id, name: scope.stagePipeline.name },
      rows: scope.stagePipeline.stages.map((stage) => {
        const row = stageTotals.get(stage.id);
        return {
          stageId: stage.id,
          name: stage.name,
          probability: stage.probability,
          count: num(row?.count),
          amount: num(row?.amount),
          otherCurrency: num(row?.other),
        };
      }),
    },
    revenue: {
      months: fillMonths(months.keys, new Map(revenueRows.map((row) => [row.bucket, row.amount]))),
      otherCurrency: num(revenueOther[0]?.count),
    },
    lostReasons: lostRows
      .map((row) => ({ reason: row.reason ?? "other", count: num(row.count) }))
      .sort((a, b) => b.count - a.count),
    members: members
      .map((member) => {
        const row = memberTotals.get(member.userId);
        const won = num(row?.won);
        const lost = num(row?.lost);
        return {
          userId: member.userId,
          name: member.name,
          won,
          wonAmount: num(row?.wonAmount),
          lost,
          open: num(row?.open),
          openAmount: num(row?.openAmount),
          winRate: winRate(won, lost),
        };
      })
      .sort((a, b) => b.wonAmount - a.wonAmount || b.won - a.won || a.name.localeCompare(b.name)),
    forecast: {
      months: [
        { month: forecast[0].month, amount: num(forecastRow[0]?.current) },
        { month: forecast[1].month, amount: num(forecastRow[0]?.next) },
      ],
      otherCurrency: num(forecastRow[0]?.other),
    },
    cycleDays: closed[0]?.cycleDays ?? null,
    winRate: winRate(num(closed[0]?.won), num(closed[0]?.lost)),
    lost: num(closed[0]?.lost),
    conversion: stageConversion(scope.stagePipeline.stages, cohort),
  };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboard>>;

/** Deals of the stage pipeline created in the period with every stage they were on (SPEC §8). */
async function conversionCohort(
  ctx: WorkspaceContext,
  scope: DashboardScope,
  start: Date,
  end: Date,
): Promise<ConversionDeal[]> {
  const cohortWhere = and(
    eq(deals.organizationId, ctx.organizationId),
    eq(deals.pipelineId, scope.stagePipeline.id),
    gte(deals.createdAt, start),
    lt(deals.createdAt, end),
    scope.ownerId ? eq(deals.ownerId, scope.ownerId) : undefined,
  );
  const [cohort, events] = await Promise.all([
    db.select({ id: deals.id, status: deals.status, stageId: deals.stageId }).from(deals).where(cohortWhere),
    db
      .select({
        dealId: activities.entityId,
        stageId: sql<string | null>`coalesce(${activities.meta}->>'toStageId', ${activities.meta}->>'stageId')`,
      })
      .from(activities)
      .where(
        and(
          eq(activities.organizationId, ctx.organizationId),
          eq(activities.entityType, "deal"),
          inArray(activities.action, ["created", "stage_changed"]),
          inArray(activities.entityId, db.select({ id: deals.id }).from(deals).where(cohortWhere)),
        ),
      ),
  ]);
  const visited = new Map<string, string[]>();
  for (const event of events) {
    if (!event.stageId) continue;
    const list = visited.get(event.dealId) ?? [];
    list.push(event.stageId);
    visited.set(event.dealId, list);
  }
  return cohort.map((deal) => ({ status: deal.status, stageIds: [deal.stageId, ...(visited.get(deal.id) ?? [])] }));
}
