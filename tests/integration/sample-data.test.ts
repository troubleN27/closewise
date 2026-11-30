import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { activities, companies, contacts, deals, notes, tasks } from "@/db/schema";
import { requireWorkspace } from "@/lib/access";
import { countUsage } from "@/lib/limits";
import { parseDashboardFilters } from "@/lib/crm-filters";
import { getDashboard, resolveDashboardScope } from "@/server/dashboard";
import { removeSampleData } from "@/server/sample-actions";
import { hasSampleData, seedSampleData } from "@/server/sample-data";
import {
  addMember,
  cleanup,
  createUser,
  createWorkspace,
  insertCompany,
  insertContact,
  insertStage,
  setSubscription,
  signInAs,
  type TestUser,
} from "./helpers";

async function countRows(table: typeof companies | typeof contacts | typeof deals | typeof tasks | typeof notes, organizationId: string) {
  return (await db.select({ id: table.id }).from(table).where(eq(table.organizationId, organizationId))).length;
}

describe("sample data (SPEC §5)", () => {
  let owner: TestUser;
  let rep: TestUser;
  let ws: Awaited<ReturnType<typeof createWorkspace>>;
  let foreign: Awaited<ReturnType<typeof createWorkspace>>;

  beforeAll(async () => {
    owner = await createUser("SampleOwner");
    rep = await createUser("SampleRep");
    ws = await createWorkspace("Samples", owner);
    await addMember(ws.id, rep, "member");
    // The helper's pipeline has one stage; add the rest of a standard five-stage pipeline.
    for (const [index, name] of ["Qualified", "Meeting", "Proposal", "Negotiation"].entries()) {
      await insertStage(ws.id, ws.pipelineId, name, index + 1, 25 + index * 20);
    }
    foreign = await createWorkspace("SamplesForeign", owner);
    await seedSampleData({ organizationId: ws.id, userId: owner.id, locale: "ru" });
    await seedSampleData({ organizationId: foreign.id, userId: owner.id, locale: "en" });
  });

  afterAll(cleanup);

  it("fills the workspace and does not count towards Free limits", async () => {
    expect(await countRows(companies, ws.id)).toBe(8);
    expect(await countRows(contacts, ws.id)).toBe(25);
    expect(await countRows(deals, ws.id)).toBe(18);
    expect(await countRows(tasks, ws.id)).toBe(20);
    expect(await countRows(notes, ws.id)).toBe(15);
    expect(await countUsage(ws.id, "contacts")).toBe(0);
    expect(await countUsage(ws.id, "openDeals")).toBe(0);
    expect(await hasSampleData(ws.id)).toBe(true);
  });

  it("brings the dashboard to life", async () => {
    await setSubscription(ws.id, { status: "active" });
    signInAs(owner);
    const ctx = await requireWorkspace(ws.slug);
    const clock = { timeZone: "UTC", now: new Date() };
    const { scope } = await resolveDashboardScope(ctx, parseDashboardFilters({ period: "last_12_months" }), clock);
    const data = await getDashboard(ctx, scope);
    expect(data.open.count).toBe(12);
    expect(data.won.count).toBe(4);
    if (!data.pro) throw new Error("Pro reports expected");
    expect(data.lost).toBe(2);
    expect(data.conversion.total).toBe(18);
    expect(data.conversion.won.count).toBe(4);
    expect(data.tasks.overdue).toBeGreaterThanOrEqual(2);
    await setSubscription(ws.id, { status: null });
  });

  it("does not let a member delete samples", async () => {
    signInAs(rep);
    expect(await removeSampleData(ws.slug)).toEqual({ ok: false, error: "FORBIDDEN" });
  });

  it("deletes samples with their feed and keeps the user's own records", async () => {
    const companyId = await insertCompany(ws.id, owner, "Own company");
    const contactId = await insertContact(ws.id, owner, { firstName: "Own" });
    const [sampleCompany] = await db
      .select({ id: companies.id })
      .from(companies)
      .where(and(eq(companies.organizationId, ws.id), eq(companies.isSample, true)))
      .limit(1);
    await db.update(contacts).set({ companyId: sampleCompany.id }).where(eq(contacts.id, contactId));

    signInAs(owner);
    const result = await removeSampleData(ws.slug);
    expect(result).toEqual({ ok: true, data: { count: 86 } });

    expect(await hasSampleData(ws.id)).toBe(false);
    expect(await countRows(companies, ws.id)).toBe(1);
    expect(await countRows(contacts, ws.id)).toBe(1);
    expect(await countRows(deals, ws.id)).toBe(0);
    const [own] = await db.select().from(contacts).where(eq(contacts.id, contactId));
    expect(own.companyId).toBeNull();
    expect(companyId).toBeTruthy();
    const feed = await db.select({ id: activities.id }).from(activities).where(eq(activities.organizationId, ws.id));
    expect(feed).toHaveLength(0);

    // The other workspace keeps its samples.
    expect(await countRows(deals, foreign.id)).toBe(18);
    expect(await hasSampleData(foreign.id)).toBe(true);
  });
});
