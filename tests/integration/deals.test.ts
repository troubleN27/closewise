import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { deals } from "@/db/schema";
import { requireWorkspace } from "@/lib/access";
import { parseDealFilters } from "@/lib/crm-filters";
import {
  createDeal,
  deleteDeals,
  markDealLost,
  markDealWon,
  moveDeal,
  reopenDeal,
  updateDeal,
} from "@/server/deal-actions";
import { getDeal, listBoard, listDeals } from "@/server/deals";
import { dealsCsv } from "@/server/exports";
import { createStage, deletePipeline, deleteStage, reorderStages } from "@/server/pipeline-actions";
import { listPipelines } from "@/server/pipelines";
import { search } from "@/server/search-actions";
import { createTask, deleteTask, setTaskCompleted, updateTask } from "@/server/task-actions";
import { getTask, listOpenTasks } from "@/server/tasks";
import {
  activityActions,
  addMember,
  cleanup,
  columnOrder,
  createUser,
  createWorkspace,
  dealRow,
  insertContact,
  insertDeal,
  insertPipeline,
  insertStage,
  insertTask,
  signInAs,
  taskRow,
  type TestUser,
  setSubscription,
} from "./helpers";

type Workspace = Awaited<ReturnType<typeof createWorkspace>>;

const ok = <T,>(result: { ok: true; data: T } | { ok: false; error: string }): T => {
  if (!result.ok) throw new Error(`Action failed: ${result.error}`);
  return result.data;
};

describe("pipelines, deals and tasks", () => {
  let owner: TestUser;
  let admin: TestUser;
  let member: TestUser;
  let ws: Workspace;
  let stageA: string; // the helper's first stage
  let stageB: string;
  let stageC: string;

  const dealInput = (title: string, stageId: string, extra: Record<string, unknown> = {}) => ({
    title,
    amount: "1000",
    currency: "USD",
    pipelineId: ws.pipelineId,
    stageId,
    ...extra,
  });

  beforeAll(async () => {
    owner = await createUser("DealOwner");
    admin = await createUser("DealAdmin");
    member = await createUser("DealMember");
    ws = await createWorkspace("Deals", owner);
    // Pro: these tests cover CRM behaviour, not plan limits (see limits.test.ts).
    await setSubscription(ws.id, { status: "active" });
    await addMember(ws.id, admin, "admin");
    await addMember(ws.id, member, "member");
    const pipelines = await listPipelines(await (signInAs(owner), requireWorkspace(ws.slug)));
    stageA = pipelines[0].stages[0].id;
    stageB = await insertStage(ws.id, ws.pipelineId, "Meeting", 1, 50);
    stageC = await insertStage(ws.id, ws.pipelineId, "Proposal", 2, 70);
  });

  afterAll(cleanup);

  it("creates deals at the end of their column", async () => {
    signInAs(member);
    const first = ok(await createDeal(ws.slug, dealInput("First", stageA))).id;
    const second = ok(await createDeal(ws.slug, dealInput("Second", stageA))).id;
    expect(await columnOrder(stageA)).toEqual([first, second]);
    const created = await activityActions(first);
    expect(created[0]).toMatchObject({ action: "created", meta: { title: "First", stageId: stageA } });
  });

  it("moves deals between and inside columns and keeps the order", async () => {
    signInAs(member);
    const x = ok(await createDeal(ws.slug, dealInput("X", stageB))).id;
    const y = ok(await createDeal(ws.slug, dealInput("Y", stageB))).id;
    const z = ok(await createDeal(ws.slug, dealInput("Z", stageC))).id;

    // Z goes between X and Y.
    ok(await moveDeal(ws.slug, { dealId: z, stageId: stageB, prevId: x, nextId: y }));
    expect(await columnOrder(stageB)).toEqual([x, z, y]);
    expect(await columnOrder(stageC)).toEqual([]);

    // Y to the top of the same column.
    ok(await moveDeal(ws.slug, { dealId: y, stageId: stageB, prevId: null, nextId: x }));
    expect(await columnOrder(stageB)).toEqual([y, x, z]);

    const feed = await activityActions(z);
    expect(feed.at(-1)).toMatchObject({
      action: "stage_changed",
      meta: { fromStageId: stageC, toStageId: stageB, fromStage: "Proposal", toStage: "Meeting" },
    });
    // A move inside a column is not a stage change.
    expect((await activityActions(y)).filter((a) => a.action === "stage_changed")).toHaveLength(0);

    const ctx = await requireWorkspace(ws.slug);
    const board = await listBoard(ctx, ws.pipelineId, {});
    expect(board.deals.filter((d) => d.stageId === stageB).map((d) => d.id)).toEqual([y, x, z]);
  });

  it("re-spaces a column when neighbours have the same position", async () => {
    const stage = await insertStage(ws.id, ws.pipelineId, "Tight", 3);
    const a = await insertDeal(ws.id, owner, { pipelineId: ws.pipelineId, stageId: stage, position: "5", title: "A" });
    const b = await insertDeal(ws.id, owner, { pipelineId: ws.pipelineId, stageId: stage, position: "5", title: "B" });
    const order = await columnOrder(stage);
    const c = await insertDeal(ws.id, owner, { pipelineId: ws.pipelineId, stageId: stageA, title: "C" });
    signInAs(owner);
    ok(await moveDeal(ws.slug, { dealId: c, stageId: stage, prevId: order[0], nextId: order[1] }));
    expect(await columnOrder(stage)).toEqual([order[0], c, order[1]]);
    const positions = await Promise.all([a, b, c].map(async (id) => Number((await dealRow(id))!.position)));
    expect(new Set(positions).size).toBe(3);
  });

  it("falls back sensibly when the board is stale", async () => {
    signInAs(owner);
    const d = ok(await createDeal(ws.slug, dealInput("Stale", stageA))).id;
    // An unknown neighbour id: the deal goes to the end of the column.
    ok(await moveDeal(ws.slug, { dealId: d, stageId: stageC, prevId: "00000000-0000-4000-8000-000000000000" }));
    expect((await columnOrder(stageC)).at(-1)).toBe(d);
  });

  it("rejects stages of another pipeline and closed deals", async () => {
    signInAs(owner);
    const other = await insertPipeline(ws.id);
    const otherStage = await insertStage(ws.id, other, "Elsewhere", 0);
    const d = ok(await createDeal(ws.slug, dealInput("Guarded", stageA))).id;
    expect(await moveDeal(ws.slug, { dealId: d, stageId: otherStage })).toEqual({ ok: false, error: "INVALID_STAGE" });
    expect(await createDeal(ws.slug, dealInput("Mismatch", otherStage))).toEqual({ ok: false, error: "INVALID_STAGE" });

    ok(await markDealWon(ws.slug, d));
    expect(await moveDeal(ws.slug, { dealId: d, stageId: stageB })).toEqual({ ok: false, error: "DEAL_CLOSED" });
  });

  it("marks deals won, lost and reopened", async () => {
    signInAs(member);
    const d = ok(await createDeal(ws.slug, dealInput("Closing", stageB))).id;

    expect(await markDealLost(ws.slug, d, { reason: "weather" })).toEqual({ ok: false, error: "VALIDATION" });
    ok(await markDealLost(ws.slug, d, { reason: "price", comment: "Too expensive" }));
    expect(await dealRow(d)).toMatchObject({ status: "lost", lostReason: "price", lostComment: "Too expensive" });
    expect((await dealRow(d))!.closedAt).toBeInstanceOf(Date);
    expect(await columnOrder(stageB)).not.toContain(d);

    ok(await reopenDeal(ws.slug, d));
    expect(await dealRow(d)).toMatchObject({ status: "open", lostReason: null, closedAt: null });
    expect((await columnOrder(stageB)).at(-1)).toBe(d);

    ok(await markDealWon(ws.slug, d));
    expect((await dealRow(d))!.status).toBe("won");
    expect((await activityActions(d)).map((a) => a.action)).toEqual(["created", "lost", "reopened", "won"]);
  });

  it("records field changes and stage changes on update", async () => {
    signInAs(owner);
    const contact = await insertContact(ws.id, owner, { firstName: "Olga" });
    const d = ok(await createDeal(ws.slug, dealInput("Rename me", stageA))).id;
    ok(await updateDeal(ws.slug, d, dealInput("Renamed", stageC, { amount: "2500", contactId: contact })));
    const feed = await activityActions(d);
    const updated = feed.find((a) => a.action === "updated")!;
    expect(updated.meta).toMatchObject({
      changes: expect.arrayContaining([
        { field: "title", from: "Rename me", to: "Renamed" },
        { field: "amount", from: 1000, to: 2500 },
        { field: "contact", from: null, to: "Olga" },
      ]),
    });
    expect(feed.some((a) => a.action === "stage_changed")).toBe(true);
    expect((await columnOrder(stageC)).at(-1)).toBe(d);
  });

  it("filters the deal list", async () => {
    signInAs(owner);
    const ctx = await requireWorkspace(ws.slug);
    const won = await listDeals(ctx, ws.pipelineId, parseDealFilters({ view: "list", status: "won" }));
    expect(won.rows.every((row) => row.status === "won")).toBe(true);
    expect(won.total).toBeGreaterThan(0);
    const big = await listDeals(ctx, ws.pipelineId, parseDealFilters({ view: "list", status: "all", amountMin: "2000" }));
    expect(big.rows.map((row) => row.title)).toEqual(["Renamed"]);
  });

  it("lets only admins manage pipelines", async () => {
    signInAs(member);
    expect(await createStage(ws.slug, ws.pipelineId, { name: "Nope", probability: 10 })).toEqual({ ok: false, error: "FORBIDDEN" });
    signInAs(admin);
    const id = ok(await createStage(ws.slug, ws.pipelineId, { name: "Won't stay", probability: 10 })).id;
    expect(await reorderStages(ws.slug, { pipelineId: ws.pipelineId, ids: [id] })).toEqual({ ok: false, error: "VALIDATION" });
    ok(await deleteStage(ws.slug, id, stageA));
  });

  it("moves all deals of a deleted stage, closed ones included", async () => {
    signInAs(admin);
    const doomed = await insertStage(ws.id, ws.pipelineId, "Doomed", 9);
    const open = await insertDeal(ws.id, owner, { pipelineId: ws.pipelineId, stageId: doomed, title: "Open one" });
    const lost = await insertDeal(ws.id, owner, { pipelineId: ws.pipelineId, stageId: doomed, title: "Lost one", status: "lost" });
    const other = await insertPipeline(ws.id, "Other");
    const foreignStage = await insertStage(ws.id, other, "Other stage", 0);

    expect(await deleteStage(ws.slug, doomed, foreignStage)).toEqual({ ok: false, error: "INVALID_STAGE" });
    expect(await deleteStage(ws.slug, doomed, doomed)).toEqual({ ok: false, error: "INVALID_STAGE" });
    ok(await deleteStage(ws.slug, doomed, stageB));
    expect((await dealRow(open))!.stageId).toBe(stageB);
    expect((await dealRow(lost))!.stageId).toBe(stageB);
    expect((await columnOrder(stageB)).at(-1)).toBe(open);
    expect((await activityActions(open)).at(-1)).toMatchObject({ action: "stage_changed", meta: { fromStage: "Doomed", toStageId: stageB } });
  });

  it("deletes a pipeline after moving its deals; the default pipeline stays", async () => {
    signInAs(owner);
    expect(await deletePipeline(ws.slug, ws.pipelineId, stageA)).toEqual({ ok: false, error: "DEFAULT_PIPELINE" });
    const extra = await insertPipeline(ws.id, "Extra");
    const extraStage = await insertStage(ws.id, extra, "Extra stage", 0);
    const d = await insertDeal(ws.id, owner, { pipelineId: extra, stageId: extraStage, title: "Travelling" });
    expect(await deletePipeline(ws.slug, extra, extraStage)).toEqual({ ok: false, error: "INVALID_STAGE" });
    ok(await deletePipeline(ws.slug, extra, stageC));
    expect(await dealRow(d)).toMatchObject({ pipelineId: ws.pipelineId, stageId: stageC });
    const ctx = await requireWorkspace(ws.slug);
    expect((await listPipelines(ctx)).some((p) => p.id === extra)).toBe(false);
  });

  it("deletes deals (admin+) and keeps their tasks unlinked", async () => {
    signInAs(owner);
    const d = ok(await createDeal(ws.slug, dealInput("To delete", stageA))).id;
    const task = await insertTask(ws.id, owner, { dealId: d });
    signInAs(member);
    expect(await deleteDeals(ws.slug, [d])).toEqual({ ok: false, error: "FORBIDDEN" });
    signInAs(admin);
    ok(await deleteDeals(ws.slug, [d]));
    expect(await dealRow(d)).toBeNull();
    expect((await taskRow(task))!.dealId).toBeNull();
    expect(await activityActions(d)).toEqual([]);
  });

  it("creates, completes and edits tasks with an activity trail", async () => {
    signInAs(member);
    const d = ok(await createDeal(ws.slug, dealInput("With tasks", stageA))).id;
    const due = "2030-01-15T09:30:00.000Z";
    const id = ok(await createTask(ws.slug, { title: "Call back", type: "call", dueAt: due, assigneeId: member.id, dealId: d })).id;
    expect((await taskRow(id))!.dueAt?.toISOString()).toBe(due);

    ok(await setTaskCompleted(ws.slug, id, true));
    expect((await taskRow(id))!.completedAt).toBeInstanceOf(Date);
    ok(await setTaskCompleted(ws.slug, id, false));
    expect((await taskRow(id))!.completedAt).toBeNull();

    ok(await updateTask(ws.slug, id, { title: "Call back", type: "meeting", dueAt: due, assigneeId: owner.id, dealId: d }));
    const feed = await activityActions(id);
    expect(feed.map((a) => a.action)).toEqual(["created", "task_completed", "task_reopened", "updated"]);
    expect(feed.at(-1)!.meta).toMatchObject({
      changes: expect.arrayContaining([
        { field: "type", from: "call", to: "meeting" },
        { field: "assignee", from: "DealMember", to: "DealOwner" },
      ]),
    });

    const ctx = await requireWorkspace(ws.slug);
    expect((await getTask(ctx, id))!.dealTitle).toBe("With tasks");
    const mine = await listOpenTasks(ctx, { assignee: "me" });
    expect(mine.rows.some((t) => t.id === id)).toBe(false);
    const all = await listOpenTasks(ctx, { assignee: "all" });
    expect(all.rows.some((t) => t.id === id)).toBe(true);
  });

  it("rejects due dates without a time zone", async () => {
    signInAs(member);
    expect(await createTask(ws.slug, { title: "Local", type: "todo", dueAt: "2030-01-15T09:30" })).toEqual({
      ok: false,
      error: "VALIDATION",
    });
  });

  it("lets members delete only their own tasks", async () => {
    const ownTask = await insertTask(ws.id, member, { assigneeId: owner.id });
    const assigned = await insertTask(ws.id, owner, { assigneeId: member.id });
    const foreign = await insertTask(ws.id, owner, { assigneeId: admin.id });

    signInAs(member);
    ok(await deleteTask(ws.slug, ownTask));
    ok(await deleteTask(ws.slug, assigned));
    expect(await deleteTask(ws.slug, foreign)).toEqual({ ok: false, error: "FORBIDDEN" });
    signInAs(admin);
    ok(await deleteTask(ws.slug, foreign));
    expect(await taskRow(foreign)).toBeNull();
  });
});

describe("deal, task and pipeline isolation", () => {
  let ownerA: TestUser;
  let ownerB: TestUser;
  let a: Workspace;
  let b: Workspace;
  let stageA: string;
  let stageB: string;
  let dealB: string;
  let taskB: string;
  let contactB: string;
  let pipelineB: string;

  beforeAll(async () => {
    ownerA = await createUser("IsoDealA");
    ownerB = await createUser("IsoDealB");
    a = await createWorkspace("IsoDealsA", ownerA);
    b = await createWorkspace("IsoDealsB", ownerB);
    signInAs(ownerA);
    stageA = (await listPipelines(await requireWorkspace(a.slug)))[0].stages[0].id;
    signInAs(ownerB);
    stageB = (await listPipelines(await requireWorkspace(b.slug)))[0].stages[0].id;
    dealB = await insertDeal(b.id, ownerB, { pipelineId: b.pipelineId, stageId: stageB, title: "Zebra secret deal" });
    taskB = await insertTask(b.id, ownerB, { title: "Zebra secret task" });
    contactB = await insertContact(b.id, ownerB, { firstName: "Zebra" });
    pipelineB = await insertPipeline(b.id, "B extra");
    await insertStage(b.id, pipelineB, "B extra stage", 0);
  });

  afterAll(cleanup);

  it("does not read foreign deals and tasks", async () => {
    signInAs(ownerA);
    const ctx = await requireWorkspace(a.slug);
    expect(await getDeal(ctx, dealB)).toBeNull();
    expect(await getTask(ctx, taskB)).toBeNull();
    expect((await listBoard(ctx, b.pipelineId, {})).deals).toEqual([]);
    expect((await listDeals(ctx, b.pipelineId, parseDealFilters({ status: "all" }))).total).toBe(0);
    expect((await listOpenTasks(ctx, { assignee: "all" })).rows.some((t) => t.id === taskB)).toBe(false);
  });

  it("does not change foreign deals, tasks or pipelines through actions", async () => {
    signInAs(ownerA);
    expect(await moveDeal(a.slug, { dealId: dealB, stageId: stageA })).toEqual({ ok: false, error: "NOT_FOUND" });
    expect(await markDealWon(a.slug, dealB)).toEqual({ ok: false, error: "NOT_FOUND" });
    expect(await deleteDeals(a.slug, [dealB])).toEqual({ ok: false, error: "NOT_FOUND" });
    expect(await setTaskCompleted(a.slug, taskB, true)).toEqual({ ok: false, error: "NOT_FOUND" });
    expect(await deleteTask(a.slug, taskB)).toEqual({ ok: false, error: "NOT_FOUND" });
    expect(await deletePipeline(a.slug, pipelineB, stageA)).toEqual({ ok: false, error: "NOT_FOUND" });
    expect(await createStage(a.slug, b.pipelineId, { name: "Injected", probability: 5 })).toEqual({ ok: false, error: "NOT_FOUND" });
    expect(await deleteStage(a.slug, stageB, stageA)).toEqual({ ok: false, error: "INVALID_STAGE" });
    // Acting on B's slug without membership.
    expect(await moveDeal(b.slug, { dealId: dealB, stageId: stageB })).toEqual({ ok: false, error: "NOT_FOUND" });

    const row = await dealRow(dealB);
    expect(row).toMatchObject({ status: "open", stageId: stageB });
    expect((await taskRow(taskB))!.completedAt).toBeNull();
  });

  it("rejects foreign IDs in deal and task forms", async () => {
    signInAs(ownerA);
    const base = { title: "Mine", amount: "1", currency: "USD", pipelineId: a.pipelineId, stageId: stageA };
    expect(await createDeal(a.slug, { ...base, contactId: contactB })).toEqual({ ok: false, error: "INVALID_CONTACT" });
    expect(await createDeal(a.slug, { ...base, pipelineId: b.pipelineId, stageId: stageB })).toEqual({ ok: false, error: "INVALID_STAGE" });
    expect(await createDeal(a.slug, { ...base, ownerId: ownerB.id })).toEqual({ ok: false, error: "INVALID_OWNER" });
    expect(await createTask(a.slug, { title: "T", type: "call", dealId: dealB })).toEqual({ ok: false, error: "INVALID_DEAL" });
    expect(await createTask(a.slug, { title: "T", type: "call", contactId: contactB })).toEqual({ ok: false, error: "INVALID_CONTACT" });

    const own = ok(await createDeal(a.slug, base)).id;
    expect(await moveDeal(a.slug, { dealId: own, stageId: stageB })).toEqual({ ok: false, error: "INVALID_STAGE" });
    expect((await db.select().from(deals).where(eq(deals.id, own)))[0].stageId).toBe(stageA);
  });

  it("searches only the current workspace", async () => {
    signInAs(ownerA);
    const mine = ok(await search(a.slug, "zebra"));
    expect([...mine.contacts, ...mine.companies, ...mine.deals, ...mine.tasks]).toEqual([]);
    expect(await search(b.slug, "zebra")).toEqual({ ok: false, error: "NOT_FOUND" });

    signInAs(ownerB);
    const theirs = ok(await search(b.slug, "zeb"));
    expect(theirs.deals.map((d) => d.id)).toEqual([dealB]);
    expect(theirs.tasks.map((t) => t.id)).toEqual([taskB]);
    expect(theirs.contacts.map((c) => c.id)).toEqual([contactB]);
  });

  it("does not export foreign deals", async () => {
    signInAs(ownerA);
    const foreign = await dealsCsv(new Request(`http://localhost/en/app/${b.slug}/deals/export`), { locale: "en", workspace: b.slug });
    expect(foreign.status).toBe(404);
    signInAs(null);
    const anonymous = await dealsCsv(new Request(`http://localhost/en/app/${a.slug}/deals/export`), { locale: "en", workspace: a.slug });
    expect(anonymous.status).toBe(401);
  });
});
