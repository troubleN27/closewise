import { describe, expect, it } from "vitest";
import { parseDashboardFilters } from "@/lib/crm-filters";
import {
  fillMonths,
  forecastMonths,
  periodRange,
  revenueMonths,
  share,
  stageConversion,
  todayRange,
  winRate,
} from "@/lib/dashboard-calc";
import { isValidTimeZone, toTimeZone, zonedMidnight } from "@/lib/timezone";

const iso = (range: { start: Date; end: Date }) => [range.start.toISOString(), range.end.toISOString()];

describe("time zone", () => {
  it("accepts IANA names and falls back to UTC", () => {
    expect(isValidTimeZone("Asia/Tashkent")).toBe(true);
    expect(isValidTimeZone("Mars/Base")).toBe(false);
    expect(isValidTimeZone("'; drop table")).toBe(false);
    expect(toTimeZone(undefined)).toBe("UTC");
    expect(toTimeZone("Europe/Berlin")).toBe("Europe/Berlin");
    expect(toTimeZone("nope")).toBe("UTC");
  });

  it("finds local midnight across DST", () => {
    expect(zonedMidnight(2026, 3, 1, "America/New_York").toISOString()).toBe("2026-03-01T05:00:00.000Z");
    expect(zonedMidnight(2026, 4, 1, "America/New_York").toISOString()).toBe("2026-04-01T04:00:00.000Z");
    expect(zonedMidnight(2026, 13, 1, "UTC").toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });
});

describe("dashboard periods", () => {
  const now = new Date("2026-11-30T20:00:00Z");

  it("uses the viewer's calendar", () => {
    // 01:00 on December 1 in Tashkent (UTC+5).
    expect(iso(periodRange("this_month", now, "Asia/Tashkent"))).toEqual([
      "2026-11-30T19:00:00.000Z",
      "2026-12-31T19:00:00.000Z",
    ]);
    expect(iso(periodRange("this_month", now, "UTC"))).toEqual(["2026-11-01T00:00:00.000Z", "2026-12-01T00:00:00.000Z"]);
  });

  it("covers every preset", () => {
    expect(iso(periodRange("last_month", now, "UTC"))).toEqual(["2026-10-01T00:00:00.000Z", "2026-11-01T00:00:00.000Z"]);
    expect(iso(periodRange("this_quarter", now, "UTC"))).toEqual(["2026-10-01T00:00:00.000Z", "2027-01-01T00:00:00.000Z"]);
    expect(iso(periodRange("this_year", now, "UTC"))).toEqual(["2026-01-01T00:00:00.000Z", "2027-01-01T00:00:00.000Z"]);
    expect(iso(periodRange("last_12_months", now, "UTC"))).toEqual([
      "2025-12-01T00:00:00.000Z",
      "2026-12-01T00:00:00.000Z",
    ]);
    expect(iso(periodRange("last_month", new Date("2026-01-15T12:00:00Z"), "UTC"))).toEqual([
      "2025-12-01T00:00:00.000Z",
      "2026-01-01T00:00:00.000Z",
    ]);
  });

  it("computes today in the time zone", () => {
    expect(iso(todayRange(now, "America/New_York"))).toEqual(["2026-11-30T05:00:00.000Z", "2026-12-01T05:00:00.000Z"]);
  });

  it("builds 12 revenue months and fills gaps", () => {
    const { keys, bounds } = revenueMonths(now, "UTC");
    expect(keys).toHaveLength(12);
    expect(keys[0]).toBe("2025-12");
    expect(keys[11]).toBe("2026-11");
    expect(bounds).toHaveLength(13);
    expect(bounds[12].toISOString()).toBe("2026-12-01T00:00:00.000Z");
    const filled = fillMonths(keys, new Map([[12, 500], [1, 100]]));
    expect(filled[0]).toEqual({ month: "2025-12", amount: 100 });
    expect(filled[5].amount).toBe(0);
    expect(filled[11]).toEqual({ month: "2026-11", amount: 500 });
  });

  it("gives forecast months as calendar dates", () => {
    expect(forecastMonths(new Date("2026-12-10T00:00:00Z"), "UTC")).toEqual([
      { month: "2026-12", from: "2026-12-01", to: "2027-01-01" },
      { month: "2027-01", from: "2027-01-01", to: "2027-02-01" },
    ]);
  });
});

describe("stage conversion", () => {
  const stages = [
    { id: "s1", name: "New" },
    { id: "s2", name: "Meeting" },
    { id: "s3", name: "Proposal" },
  ];

  it("counts deals that reached each stage", () => {
    const result = stageConversion(stages, [
      { status: "open", stageIds: ["s1"] },
      { status: "open", stageIds: ["s1", "s2"] },
      { status: "lost", stageIds: ["s1", "s2", "s3"] },
      // Created straight on the second stage: it passed the first one too.
      { status: "open", stageIds: ["s2"] },
      { status: "won", stageIds: ["s1"] },
      // Only stages of another pipeline: not part of the funnel.
      { status: "open", stageIds: ["other"] },
    ]);
    expect(result.total).toBe(5);
    expect(result.stages.map((row) => [row.reached, row.rate])).toEqual([
      [5, 100],
      [4, 80],
      [2, 50],
    ]);
    expect(result.won).toEqual({ count: 1, rate: 50 });
  });

  it("handles an empty cohort", () => {
    const result = stageConversion(stages, []);
    expect(result.total).toBe(0);
    expect(result.stages.every((row) => row.rate === null)).toBe(true);
    expect(result.won.rate).toBeNull();
  });

  it("rounds shares and win rate", () => {
    expect(share(1, 3)).toBe(33.3);
    expect(share(1, 0)).toBeNull();
    expect(winRate(3, 1)).toBe(75);
    expect(winRate(0, 0)).toBeNull();
  });
});

describe("dashboard filters", () => {
  it("parses tolerant values", () => {
    expect(parseDashboardFilters({})).toEqual({ period: "this_month", pipeline: undefined, owner: undefined });
    expect(
      parseDashboardFilters({ period: "this_year", pipeline: "00000000-0000-4000-8000-000000000001", owner: "bad" }),
    ).toEqual({ period: "this_year", pipeline: "00000000-0000-4000-8000-000000000001", owner: undefined });
    expect(parseDashboardFilters({ period: "forever" }).period).toBe("this_month");
  });
});
