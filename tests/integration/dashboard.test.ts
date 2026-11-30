import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/db";
import { activities } from "@/db/schema";
import { requireWorkspace, type WorkspaceContext } from "@/lib/access";
import { parseDashboardFilters } from "@/lib/crm-filters";
import { getDashboard, resolveDashboardScope } from "@/server/dashboard";
import {
  addMember,
  cleanup,
  createUser,
  createWorkspace,
  insertDeal,
  insertPipeline,
  insertStage,
  insertTask,
  signInAs,
  type TestUser,
  setSubscription,
} from "./helpers";

/** Fixed clock: 15 June 2026, 12:00 UTC; the period is June 2026. */
const clock = { timeZone: "UTC", now: new Date("2026-06-15T12:00:00Z") };
const at = (value: string) => new Date(value);

describe("dashboard calculations", () => {
  let owner: TestUser;
  let rep: TestUser;
  let outsider: TestUser;
  let ctx: WorkspaceContext;
  let ws: Awaited<ReturnType<typeof createWorkspace>>;
  let foreign: Awaited<ReturnType<typeof createWorkspace>>;
  let stageA: string;
  let stageB: string;
  let stageC: string;
  let partners: string;
  let partnerStage: string;

  async function dashboard(params: Record<string, string> = {}) {
    const { scope } = await resolveDashboardScope(ctx, parseDashboardFilters(params), clock);
    return getDashboard(ctx, scope);
  }

  async function dealActivity(dealId: string, action: string, meta: Record<string, unknown>) {
    await db.insert(activities).values({ organizationId: ws.id, actorId: owner.id, entityType: "deal", entityId: dealId, action, meta });
  }

  beforeAll(async () => {
    owner = await createUser("DashOwner");
    rep = await createUser("DashRep");
    outsider = await createUser("DashOutsider");
    ws = await createWorkspace("Dash", owner);
    // Pro: these tests cover CRM behaviour, not plan limits (see limits.test.ts).
    await setSubscription(ws.id, { status: "active" });
    await addMember(ws.id, rep, "member");
    foreign = await createWorkspace("DashForeign", outsider);

    signInAs(owner);
    ctx = await requireWorkspace(ws.slug);
    // The helper's default pipeline has one stage ("New", position 0, 10%).
    const { scope } = await resolveDashboardScope(ctx, parseDashboardFilters({}), clock);
    stageA = scope.stagePipeline.stages[0].id;
    stageB = await insertStage(ws.id, ws.pipelineId, "Meeting", 1, 50);
    stageC = await insertStage(ws.id, ws.pipelineId, "Proposal", 2, 70);
    partners = await insertPipeline(ws.id);
    partnerStage = await insertStage(ws.id, partners, "Intro", 0, 30);

    const base = { pipelineId: ws.pipelineId };
    // Open deals.
    const d1 = await insertDeal(ws.id, owner, {
      ...base, stageId: stageA, amount: "1000", expectedCloseDate: "2026-06-20", createdAt: at("2026-06-02T09:00:00Z"),
    });
    await dealActivity(d1, "created", { stageId: stageA });
    const d2 = await insertDeal(ws.id, rep, {
      ...base, stageId: stageB, amount: "2000", expectedCloseDate: "2026-07-05", createdAt: at("2026-06-03T09:00:00Z"),
    });
    await dealActivity(d2, "created", { stageId: stageA });
    await dealActivity(d2, "stage_changed", { fromStageId: stageA, toStageId: stageB });
    await insertDeal(ws.id, owner, {
      ...base, stageId: stageC, amount: "500", currency: "EUR", expectedCloseDate: "2026-06-10", createdAt: at("2026-04-01T09:00:00Z"),
    });
    await insertDeal(ws.id, owner, {
      pipelineId: partners, stageId: partnerStage, amount: "700", expectedCloseDate: "2026-06-25", createdAt: at("2026-03-01T09:00:00Z"),
    });
    // Closed deals.
    await insertDeal(ws.id, owner, {
      ...base, stageId: stageC, amount: "3000", status: "won",
      createdAt: at("2026-06-01T00:00:00Z"), closedAt: at("2026-06-11T00:00:00Z"),
    });
    await insertDeal(ws.id, rep, {
      ...base, stageId: stageB, amount: "1000", status: "won",
      createdAt: at("2026-05-20T00:00:00Z"), closedAt: at("2026-06-05T00:00:00Z"),
    });
    const lost = await insertDeal(ws.id, owner, {
      ...base, stageId: stageA, amount: "800", status: "lost", lostReason: "price",
      createdAt: at("2026-06-02T00:00:00Z"), closedAt: at("2026-06-03T00:00:00Z"),
    });
    await dealActivity(lost, "created", { stageId: stageA });
    await insertDeal(ws.id, rep, {
      ...base, stageId: stageB, amount: "900", status: "lost", lostReason: "competitor",
      createdAt: at("2026-05-01T00:00:00Z"), closedAt: at("2026-05-28T00:00:00Z"),
    });
    await insertDeal(ws.id, owner, {
      ...base, stageId: stageA, amount: "4000", status: "won",
      createdAt: at("2026-01-01T00:00:00Z"), closedAt: at("2026-02-10T00:00:00Z"),
    });

    // Tasks: overdue, today, tomorrow, completed overdue, overdue of the rep.
    await insertTask(ws.id, owner, { dueAt: at("2026-06-15T10:00:00Z") });
    await insertTask(ws.id, owner, { dueAt: at("2026-06-15T18:00:00Z") });
    await insertTask(ws.id, owner, { dueAt: at("2026-06-16T10:00:00Z") });
    await insertTask(ws.id, owner, { dueAt: at("2026-06-14T10:00:00Z"), completedAt: at("2026-06-14T11:00:00Z") });
    await insertTask(ws.id, rep, { dueAt: at("2026-06-01T10:00:00Z") });

    // Another workspace with June revenue and an open deal: must never be counted.
    await insertDeal(foreign.id, outsider, {
      pipelineId: foreign.pipelineId, stageId: (await resolveForeignStage()), amount: "9999", status: "won",
      createdAt: at("2026-06-01T00:00:00Z"), closedAt: at("2026-06-10T00:00:00Z"),
    });
    await insertTask(foreign.id, outsider, { dueAt: at("2026-06-01T10:00:00Z") });
  });

  async function resolveForeignStage() {
    signInAs(outsider);
    const foreignCtx = await requireWorkspace(foreign.slug);
    const { scope } = await resolveDashboardScope(foreignCtx, parseDashboardFilters({}), clock);
    signInAs(owner);
    return scope.stagePipeline.stages[0].id;
  }

  afterAll(cleanup);

  it("computes the Free metrics", async () => {
    const data = await dashboard();
    expect(data.open).toEqual({ count: 4, amount: 3700, otherCurrency: 1 });
    expect(data.won).toEqual({ count: 2, amount: 4000, otherCurrency: 0 });
    expect(data.tasks).toEqual({ overdue: 2, today: 1 });
    expect(data.stages.pipeline.id).toBe(ws.pipelineId);
    expect(data.stages.rows.map((row) => [row.name, row.count, row.amount, row.otherCurrency])).toEqual([
      ["New", 1, 1000, 0],
      ["Meeting", 1, 2000, 0],
      ["Proposal", 1, 0, 1],
    ]);
  });

  it("computes the Pro metrics", async () => {
    const data = await dashboard();
    expect(data.revenue.months).toHaveLength(12);
    expect(data.revenue.months[11]).toEqual({ month: "2026-06", amount: 4000 });
    expect(data.revenue.months[7]).toEqual({ month: "2026-02", amount: 4000 });
    expect(data.revenue.months.reduce((sum, month) => sum + month.amount, 0)).toBe(8000);
    expect(data.lostReasons).toEqual([{ reason: "price", count: 1 }]);
    expect(data.lost).toBe(1);
    expect(data.winRate).toBe(66.7);
    expect(data.cycleDays).toBeCloseTo(13, 5);
    // 1000 × 10% + 700 × 30% this month, 2000 × 50% next month; the EUR deal is left out.
    expect(data.forecast.months).toEqual([
      { month: "2026-06", amount: 310 },
      { month: "2026-07", amount: 1000 },
    ]);
    expect(data.forecast.otherCurrency).toBe(1);

    const byName = Object.fromEntries(data.members.map((row) => [row.name, row]));
    expect(byName.DashOwner).toMatchObject({ won: 1, wonAmount: 3000, lost: 1, open: 3, openAmount: 1700, winRate: 50 });
    expect(byName.DashRep).toMatchObject({ won: 1, wonAmount: 1000, lost: 0, open: 1, openAmount: 2000, winRate: 100 });
  });

  it("computes stage conversion from activity", async () => {
    const { conversion } = await dashboard();
    // Cohort created in June in the default pipeline: d1 (New), d2 (New → Meeting), won, lost (New).
    expect(conversion.total).toBe(4);
    expect(conversion.stages.map((row) => [row.name, row.reached, row.rate])).toEqual([
      ["New", 4, 100],
      ["Meeting", 2, 50],
      ["Proposal", 1, 50],
    ]);
    expect(conversion.won).toEqual({ count: 1, rate: 100 });
  });

  it("applies the period filter", async () => {
    const data = await dashboard({ period: "last_month" });
    expect(data.won.count).toBe(0);
    expect(data.lostReasons).toEqual([{ reason: "competitor", count: 1 }]);
    expect(data.open.count).toBe(4); // open deals are not limited by the period
    const year = await dashboard({ period: "this_year" });
    expect(year.won).toMatchObject({ count: 3, amount: 8000 });
  });

  it("applies the pipeline and owner filters", async () => {
    const partner = await dashboard({ pipeline: partners });
    expect(partner.open).toEqual({ count: 1, amount: 700, otherCurrency: 0 });
    expect(partner.won.count).toBe(0);
    expect(partner.stages.pipeline.id).toBe(partners);
    expect(partner.stages.rows).toMatchObject([{ name: "Intro", count: 1, amount: 700 }]);

    const mine = await dashboard({ owner: rep.id });
    expect(mine.open).toEqual({ count: 1, amount: 2000, otherCurrency: 0 });
    expect(mine.won).toMatchObject({ count: 1, amount: 1000 });
    expect(mine.tasks).toEqual({ overdue: 1, today: 0 });
    expect(mine.members.map((row) => row.name)).toEqual(["DashRep"]);
  });

  it("ignores pipelines and owners of other workspaces", async () => {
    const all = await dashboard();
    const forged = await dashboard({ pipeline: foreign.pipelineId, owner: outsider.id });
    expect(forged.open).toEqual(all.open);
    expect(forged.won).toEqual(all.won);
    expect(forged.stages.pipeline.id).toBe(ws.pipelineId);
    expect(forged.members.map((row) => row.name).sort()).toEqual(["DashOwner", "DashRep"]);
  });
});
