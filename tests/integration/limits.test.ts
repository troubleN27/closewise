import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { contacts, deals, invitation, member } from "@/db/schema";
import { requireWorkspace } from "@/lib/access";
import { assertSeatForInvitation, assertSeatForMember, getUsage, isMemberReadOnly } from "@/lib/limits";
import { createContact, updateContact } from "@/server/contact-actions";
import { createDeal, moveDeal, reopenDeal } from "@/server/deal-actions";
import { createPipeline, renamePipeline } from "@/server/pipeline-actions";
import { createTask } from "@/server/task-actions";
import { getDashboard, resolveDashboardScope } from "@/server/dashboard";
import { parseDashboardFilters } from "@/lib/crm-filters";
import {
  addMember,
  cleanup,
  createInvitation,
  createUser,
  createWorkspace,
  insertContact,
  insertDeal,
  insertPipeline,
  insertStage,
  setSubscription,
  signInAs,
  type TestUser,
} from "./helpers";

const limitReached = (limit: string) => ({ ok: false, error: "LIMIT_REACHED", details: { limit } });

async function fillContacts(organizationId: string, owner: TestUser, count: number, isSample = false) {
  await db.insert(contacts).values(
    Array.from({ length: count }, (_, i) => ({
      organizationId,
      firstName: `Bulk ${i}`,
      ownerId: owner.id,
      createdBy: owner.id,
      isSample,
    })),
  );
}

async function fillOpenDeals(ws: { id: string; pipelineId: string }, stageId: string, owner: TestUser, count: number, isSample = false) {
  await db.insert(deals).values(
    Array.from({ length: count }, (_, i) => ({
      organizationId: ws.id,
      title: `Deal ${i}`,
      currency: "USD",
      pipelineId: ws.pipelineId,
      stageId,
      position: String(i + 1),
      ownerId: owner.id,
      createdBy: owner.id,
      isSample,
    })),
  );
}

describe("Free limits (SPEC §7.3)", () => {
  let owner: TestUser;
  let ws: Awaited<ReturnType<typeof createWorkspace>>;
  let stageId: string;

  beforeEach(async () => {
    owner = await createUser("Owner");
    ws = await createWorkspace("Limits", owner);
    stageId = await insertStage(ws.id, ws.pipelineId, "Qualified", 1);
    signInAs(owner);
  });

  afterEach(cleanup);

  it("contacts: the 251st is refused, sample contacts do not count, Pro lifts the limit", async () => {
    await fillContacts(ws.id, owner, 249);
    await fillContacts(ws.id, owner, 30, true);
    const first = await createContact(ws.slug, { firstName: "Number 250" });
    expect(first.ok).toBe(true);
    expect(await createContact(ws.slug, { firstName: "Number 251" })).toEqual(limitReached("contacts"));
    expect((await getUsage(ws.id)).contacts).toBe(250);

    // Editing existing contacts is still allowed above the limit.
    if (first.ok && first.data.status === "saved") {
      expect((await updateContact(ws.slug, first.data.id, { firstName: "Edited" })).ok).toBe(true);
    }

    await setSubscription(ws.id, { status: "trialing" });
    expect((await createContact(ws.slug, { firstName: "Number 251" })).ok).toBe(true);
  });

  it("pipelines: one on Free", async () => {
    expect(await createPipeline(ws.slug, { name: "Partners", locale: "en" })).toEqual(limitReached("pipelines"));
    await setSubscription(ws.id, { status: "active" });
    expect((await createPipeline(ws.slug, { name: "Partners", locale: "en" })).ok).toBe(true);
  });

  it("open deals: 50 on Free, reopening counts, closed and sample deals do not", async () => {
    await fillOpenDeals(ws, stageId, owner, 49);
    await fillOpenDeals(ws, stageId, owner, 5, true);
    const won = await insertDeal(ws.id, owner, { pipelineId: ws.pipelineId, stageId, status: "won", closedAt: new Date() });

    const deal = { title: "Fiftieth", amount: 10, currency: "USD", pipelineId: ws.pipelineId, stageId, ownerId: owner.id };
    expect((await createDeal(ws.slug, deal)).ok).toBe(true);
    expect(await createDeal(ws.slug, { ...deal, title: "Fifty-first" })).toEqual(limitReached("openDeals"));
    expect(await reopenDeal(ws.slug, won)).toEqual(limitReached("openDeals"));

    await setSubscription(ws.id, { status: "trialing" });
    expect((await reopenDeal(ws.slug, won)).ok).toBe(true);
  });

  it("seats: owner + members + pending invitations; a re-invite of the same email is not counted twice", async () => {
    await createInvitation(ws.id, owner, "first@closewise.test");
    await expect(assertSeatForInvitation(ws.id, "second@closewise.test")).rejects.toMatchObject({
      code: "LIMIT_REACHED",
      details: { limit: "members" },
    });
    await expect(assertSeatForInvitation(ws.id, "FIRST@closewise.test")).resolves.toBeUndefined();
    // Accepting the pending invitation fills the second seat.
    await expect(assertSeatForMember(ws.id)).resolves.toBeUndefined();
    expect((await getUsage(ws.id)).members).toBe(2);

    await setSubscription(ws.id, { status: "active" });
    await expect(assertSeatForInvitation(ws.id, "second@closewise.test")).resolves.toBeUndefined();
  });

  it("expired invitations do not take a seat", async () => {
    await db.insert(invitation).values({
      organizationId: ws.id,
      inviterId: owner.id,
      email: "old@closewise.test",
      role: "member",
      status: "pending",
      expiresAt: new Date(Date.now() - 1000),
    });
    expect((await getUsage(ws.id)).members).toBe(1);
  });

  it("the dashboard computes Pro reports only on Pro", async () => {
    await insertDeal(ws.id, owner, { pipelineId: ws.pipelineId, stageId, status: "won", amount: "500", closedAt: new Date() });
    const load = async () => {
      const ctx = await requireWorkspace(ws.slug);
      const { scope } = await resolveDashboardScope(ctx, parseDashboardFilters({}), { timeZone: "UTC", now: new Date() });
      return getDashboard(ctx, scope);
    };
    const free = await load();
    expect(free.pro).toBe(false);
    expect(free.won.amount).toBe(500);
    expect(free.revenue.months.every((month) => month.amount === 0)).toBe(true);
    expect(free.members.every((row) => row.won === 0 && row.wonAmount === 0)).toBe(true);

    await setSubscription(ws.id, { status: "active" });
    const pro = await load();
    expect(pro.pro).toBe(true);
    expect(pro.revenue.months.at(-1)?.amount).toBe(500);
  });

  it("past due keeps Pro for 7 days, then Free rules apply", async () => {
    await setSubscription(ws.id, { status: "past_due", pastDueSince: new Date(Date.now() - 3 * 24 * 3600 * 1000) });
    expect((await requireWorkspace(ws.slug)).plan).toBe("pro");
    await setSubscription(ws.id, { status: "past_due", pastDueSince: new Date(Date.now() - 8 * 24 * 3600 * 1000) });
    expect((await requireWorkspace(ws.slug)).plan).toBe("free");
    expect(await createPipeline(ws.slug, { name: "Partners", locale: "en" })).toEqual(limitReached("pipelines"));
  });
});

describe("after a downgrade (SPEC §7.3)", () => {
  let owner: TestUser;
  let early: TestUser;
  let late: TestUser;
  let ws: Awaited<ReturnType<typeof createWorkspace>>;
  let extraPipeline: string;
  let extraStage: string;
  let extraDeal: string;

  beforeEach(async () => {
    [owner, early, late] = await Promise.all([createUser("Owner"), createUser("Early"), createUser("Late")]);
    ws = await createWorkspace("Downgraded", owner);
    await addMember(ws.id, early, "admin");
    await new Promise((resolve) => setTimeout(resolve, 5));
    await addMember(ws.id, late, "member");
    extraPipeline = await insertPipeline(ws.id, "Partners");
    extraStage = await insertStage(ws.id, extraPipeline, "Intro", 0);
    extraDeal = await insertDeal(ws.id, owner, { pipelineId: extraPipeline, stageId: extraStage });
    // Was Pro, the subscription was deleted → Free.
    await setSubscription(ws.id, { status: "canceled" });
  });

  afterEach(cleanup);

  it("data is kept; the last joined member beyond the limit is read-only", async () => {
    expect((await getUsage(ws.id)).members).toBe(3);
    expect(await isMemberReadOnly(ws.id, owner.id)).toBe(false);
    expect(await isMemberReadOnly(ws.id, early.id)).toBe(false);
    expect(await isMemberReadOnly(ws.id, late.id)).toBe(true);

    signInAs(late);
    const ctx = await requireWorkspace(ws.slug);
    expect(ctx.readOnly).toBe(true);
    expect(await createContact(ws.slug, { firstName: "Blocked" })).toEqual({ ok: false, error: "READ_ONLY" });
    expect(await createTask(ws.slug, { title: "Blocked", type: "call", assigneeId: late.id })).toEqual({
      ok: false,
      error: "READ_ONLY",
    });
    // Viewing still works.
    expect((await requireWorkspace(ws.slug, { action: "record.view" })).organizationId).toBe(ws.id);

    signInAs(early);
    expect((await requireWorkspace(ws.slug)).readOnly).toBe(false);
  });

  it("freeing a seat lifts read-only mode", async () => {
    const { eq, and } = await import("drizzle-orm");
    await db.delete(member).where(and(eq(member.organizationId, ws.id), eq(member.userId, early.id)));
    expect(await isMemberReadOnly(ws.id, late.id)).toBe(false);
  });

  it("pipelines other than the default one are view-only", async () => {
    signInAs(owner);
    const locked = { ok: false, error: "PIPELINE_LOCKED" };
    expect(await renamePipeline(ws.slug, extraPipeline, { name: "Renamed" })).toEqual(locked);
    expect(await moveDeal(ws.slug, { dealId: extraDeal, stageId: extraStage })).toEqual(locked);
    expect(
      await createDeal(ws.slug, { title: "New", amount: 0, currency: "USD", pipelineId: extraPipeline, stageId: extraStage, ownerId: owner.id }),
    ).toEqual(locked);
    expect((await insertContact(ws.id, owner)).length).toBeGreaterThan(0);

    await setSubscription(ws.id, { status: "active" });
    expect((await renamePipeline(ws.slug, extraPipeline, { name: "Renamed" })).ok).toBe(true);
  });
});

