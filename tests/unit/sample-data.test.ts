import { describe, expect, it } from "vitest";
import { buildSampleData, sampleAmount } from "@/lib/sample-data";
import { locales } from "@/i18n/routing";

const NOW = new Date("2026-06-15T12:00:00Z");
const DAY = 24 * 60 * 60 * 1000;
const STAGES = ["s0", "s1", "s2", "s3", "s4"].map((id, index) => ({ id, name: `Stage ${index}` }));

function build(locale: "ru" | "en" = "ru", currency = "RUB") {
  let counter = 0;
  return buildSampleData({
    organizationId: "org",
    userId: "user",
    locale,
    currency,
    pipelineId: "pipe",
    stages: STAGES,
    now: NOW,
    newId: () => `id-${(counter += 1)}`,
  });
}

describe("sample data (SPEC §5)", () => {
  it.each(locales)("has the required amounts of records in %s", (locale) => {
    const data = build(locale);
    expect(data.companies).toHaveLength(8);
    expect(data.contacts).toHaveLength(25);
    expect(data.deals).toHaveLength(18);
    expect(data.tasks).toHaveLength(20);
    expect(data.notes).toHaveLength(15);
    for (const row of [...data.companies, ...data.contacts, ...data.deals, ...data.tasks, ...data.notes]) {
      expect(row.isSample).toBe(true);
      expect(row.organizationId).toBe("org");
    }
  });

  it("closes 4 won and 2 lost deals with different dates over the last 3 months", () => {
    const { deals } = build();
    const won = deals.filter((deal) => deal.status === "won");
    const lost = deals.filter((deal) => deal.status === "lost");
    expect(won).toHaveLength(4);
    expect(lost).toHaveLength(2);
    const closed = [...won, ...lost].map((deal) => (deal.closedAt as Date).getTime());
    expect(new Set(closed).size).toBe(6);
    for (const time of closed) {
      expect(time).toBeLessThan(NOW.getTime());
      expect(time).toBeGreaterThan(NOW.getTime() - 92 * DAY);
    }
    expect(lost.every((deal) => deal.lostReason)).toBe(true);
    expect(deals.filter((deal) => deal.status === "open").every((deal) => deal.closedAt === null)).toBe(true);
  });

  it("spreads open deals over all stages with increasing positions per column", () => {
    const open = build().deals.filter((deal) => deal.status === "open");
    expect(new Set(open.map((deal) => deal.stageId))).toEqual(new Set(STAGES.map((stage) => stage.id)));
    for (const stage of STAGES) {
      const positions = open.filter((deal) => deal.stageId === stage.id).map((deal) => Number(deal.position));
      expect(positions).toEqual([...positions].sort((a, b) => a - b));
      expect(new Set(positions).size).toBe(positions.length);
    }
  });

  it("has overdue, today, upcoming and undated tasks", () => {
    const { tasks } = build();
    const open = tasks.filter((task) => !task.completedAt);
    const overdue = open.filter((task) => task.dueAt && (task.dueAt as Date) < NOW);
    const soon = open.filter((task) => task.dueAt && (task.dueAt as Date).getTime() - NOW.getTime() <= 4 * 60 * 60 * 1000 && (task.dueAt as Date) > NOW);
    expect(overdue.length).toBeGreaterThanOrEqual(2);
    expect(soon.length).toBeGreaterThanOrEqual(2);
    expect(open.some((task) => task.dueAt === null)).toBe(true);
    expect(tasks.some((task) => task.completedAt)).toBe(true);
  });

  it("links records inside the generated set only", () => {
    const data = build();
    const ids = new Set([...data.companies, ...data.contacts, ...data.deals].map((row) => row.id));
    for (const contact of data.contacts) if (contact.companyId) expect(ids.has(contact.companyId)).toBe(true);
    for (const deal of data.deals) {
      expect(ids.has(deal.contactId as string)).toBe(true);
      expect(ids.has(deal.companyId as string)).toBe(true);
    }
    for (const note of data.notes) {
      const parents = [note.dealId, note.contactId, note.companyId].filter(Boolean);
      expect(parents).toHaveLength(1);
      expect(ids.has(parents[0] as string)).toBe(true);
    }
  });

  it("writes the feed the dashboard conversion needs", () => {
    const data = build();
    const won = data.deals.find((deal) => deal.status === "won")!;
    const feed = data.activities.filter((row) => row.entityId === won.id).map((row) => row.action);
    expect(feed).toEqual(["created", "stage_changed", "stage_changed", "stage_changed", "stage_changed", "won"]);
    const created = data.activities.find((row) => row.entityId === won.id && row.action === "created")!;
    expect(created.meta).toMatchObject({ stageId: "s0" });
    expect(data.activities.filter((row) => row.action === "note_added")).toHaveLength(15);
  });

  it("uses the workspace currency with round amounts", () => {
    expect(build("en", "USD").deals[0].amount).toBe("12000.00");
    expect(sampleAmount(12000, "RUB")).toBe(1080000);
    expect(sampleAmount(4500, "EUR")).toBe(4100);
    expect(build("en", "GBP").deals.every((deal) => deal.currency === "GBP")).toBe(true);
  });

  it("is deterministic and localized", () => {
    expect(build("ru").deals.map((deal) => deal.title)).toEqual(build("ru").deals.map((deal) => deal.title));
    expect(build("ru").companies[0].name).not.toBe(build("en").companies[0].name);
  });
});
