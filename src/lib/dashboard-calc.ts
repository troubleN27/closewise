import type { DashboardPeriod } from "@/lib/crm-filters";
import { zonedDate, zonedMidnight } from "@/lib/timezone";

/**
 * Pure dashboard calculations (SPEC §8): period boundaries in the viewer's time zone, month
 * buckets and stage conversion. SQL aggregates feed them; unit tests run them on fixed data.
 */

export type Range = { start: Date; end: Date };

/** Half-open range [start, end) of a dashboard period in a time zone. */
export function periodRange(period: DashboardPeriod, now: Date, timeZone: string): Range {
  const { year, month } = zonedDate(now, timeZone);
  const monthStart = (offset: number) => zonedMidnight(year, month + offset, 1, timeZone);
  switch (period) {
    case "this_month":
      return { start: monthStart(0), end: monthStart(1) };
    case "last_month":
      return { start: monthStart(-1), end: monthStart(0) };
    case "this_quarter": {
      const first = month - ((month - 1) % 3);
      return { start: zonedMidnight(year, first, 1, timeZone), end: zonedMidnight(year, first + 3, 1, timeZone) };
    }
    case "this_year":
      return { start: zonedMidnight(year, 1, 1, timeZone), end: zonedMidnight(year + 1, 1, 1, timeZone) };
    case "last_12_months":
      return { start: monthStart(-11), end: monthStart(1) };
  }
}

/** The current local day [start, end). */
export function todayRange(now: Date, timeZone: string): Range {
  const { year, month, day } = zonedDate(now, timeZone);
  return { start: zonedMidnight(year, month, day, timeZone), end: zonedMidnight(year, month, day + 1, timeZone) };
}

const pad = (value: number) => String(value).padStart(2, "0");

/** "YYYY-MM" of a month, normalising overflow (month 13 → next January). */
export function monthKey(year: number, month: number): string {
  const date = new Date(Date.UTC(year, month - 1, 1));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}`;
}

/**
 * The last 12 months (oldest first) for the revenue chart: keys and the 13 boundaries
 * (start of each month, then the end of the current one) for SQL `width_bucket`.
 */
export function revenueMonths(now: Date, timeZone: string) {
  const { year, month } = zonedDate(now, timeZone);
  const keys = Array.from({ length: 12 }, (_, index) => monthKey(year, month - 11 + index));
  const bounds = Array.from({ length: 13 }, (_, index) => zonedMidnight(year, month - 11 + index, 1, timeZone));
  return { keys, bounds };
}

/** Fills empty months with zero; `buckets` maps a 1-based month index to its sum. */
export function fillMonths(keys: string[], buckets: Map<number, number>) {
  return keys.map((month, index) => ({ month, amount: buckets.get(index + 1) ?? 0 }));
}

/**
 * Forecast months (current and next) as date ranges ["YYYY-MM-01", next "YYYY-MM-01") —
 * `expected_close_date` is a calendar date, so no time zone conversion is needed.
 */
export function forecastMonths(now: Date, timeZone: string) {
  const { year, month } = zonedDate(now, timeZone);
  return [0, 1].map((offset) => ({
    month: monthKey(year, month + offset),
    from: `${monthKey(year, month + offset)}-01`,
    to: `${monthKey(year, month + offset + 1)}-01`,
  }));
}

export type ConversionStage = { id: string; name: string };
/** A deal of the cohort: its status and every stage it is known to have been on. */
export type ConversionDeal = { status: "open" | "won" | "lost"; stageIds: string[] };

export type ConversionRow = { stageId: string; name: string; reached: number; rate: number | null };

/**
 * Stage conversion (SPEC §8): a deal "reached" a stage if it was on it or on any later one;
 * won deals passed every stage. `rate` is the share of the previous step (first stage: of the cohort).
 */
export function stageConversion(stages: ConversionStage[], cohort: ConversionDeal[]) {
  const index = new Map(stages.map((stage, position) => [stage.id, position]));
  const furthest = cohort.map((deal) => {
    if (deal.status === "won") return stages.length - 1;
    return deal.stageIds.reduce((max, id) => Math.max(max, index.get(id) ?? -1), -1);
  });
  const counted = furthest.filter((position) => position >= 0).length;
  const rows: ConversionRow[] = [];
  let previous = counted;
  stages.forEach((stage, position) => {
    const reached = furthest.filter((value) => value >= position).length;
    rows.push({ stageId: stage.id, name: stage.name, reached, rate: share(reached, previous) });
    previous = reached;
  });
  const won = cohort.filter((deal) => deal.status === "won").length;
  return { total: counted, stages: rows, won: { count: won, rate: share(won, previous) } };
}

/** Percentage 0–100 rounded to one decimal; null when there is nothing to divide by. */
export function share(part: number, whole: number): number | null {
  if (whole <= 0) return null;
  return Math.round((part / whole) * 1000) / 10;
}

/** Won share of closed deals. */
export function winRate(won: number, lost: number) {
  return share(won, won + lost);
}
