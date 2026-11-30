import { describe, expect, it } from "vitest";
import { isWriteAction } from "@/lib/permissions";
import {
  daysLeft,
  effectivePlan,
  hasLiveSubscription,
  isPipelineLocked,
  isSeatReadOnly,
  PAST_DUE_GRACE_DAYS,
  PLANS,
} from "@/lib/plans";

const DAY = 24 * 60 * 60 * 1000;
const now = new Date("2026-11-30T12:00:00Z");

describe("plans (SPEC §7.1)", () => {
  it("Free limits and unlimited Pro", () => {
    expect(PLANS.free).toEqual({
      members: 2,
      contacts: 250,
      pipelines: 1,
      openDeals: 50,
      csvImport: false,
      advancedReports: false,
    });
    expect(PLANS.pro.members).toBe(10);
    for (const key of ["contacts", "pipelines", "openDeals"] as const) expect(PLANS.pro[key]).toBe(Infinity);
    expect(PLANS.pro.csvImport && PLANS.pro.advancedReports).toBe(true);
  });
});

describe("effective plan (SPEC §7.2)", () => {
  it("no subscription is Free", () => {
    expect(effectivePlan(null, now)).toBe("free");
    expect(effectivePlan({ status: null, pastDueSince: null }, now)).toBe("free");
  });

  it("trialing and active are Pro", () => {
    expect(effectivePlan({ status: "trialing", pastDueSince: null }, now)).toBe("pro");
    expect(effectivePlan({ status: "active", pastDueSince: null }, now)).toBe("pro");
  });

  it("past due keeps Pro for less than 7 days", () => {
    const sub = (ms: number) => ({ status: "past_due", pastDueSince: new Date(now.getTime() - ms) });
    expect(effectivePlan(sub(0), now)).toBe("pro");
    expect(effectivePlan(sub(6 * DAY + 23 * 60 * 60 * 1000), now)).toBe("pro");
    expect(effectivePlan(sub(PAST_DUE_GRACE_DAYS * DAY), now)).toBe("free");
    expect(effectivePlan(sub(30 * DAY), now)).toBe("free");
    expect(effectivePlan({ status: "past_due", pastDueSince: null }, now)).toBe("pro");
  });

  it("other statuses are Free", () => {
    for (const status of ["canceled", "unpaid", "incomplete", "incomplete_expired", "paused"]) {
      expect(effectivePlan({ status, pastDueSince: null }, now)).toBe("free");
    }
  });

  it("live subscriptions are managed in the portal", () => {
    expect(hasLiveSubscription("trialing")).toBe(true);
    expect(hasLiveSubscription("past_due")).toBe(true);
    expect(hasLiveSubscription("canceled")).toBe(false);
    expect(hasLiveSubscription(null)).toBe(false);
  });
});

describe("over-limit rules (SPEC §7.3)", () => {
  it("only the default pipeline stays editable on Free", () => {
    expect(isPipelineLocked("free", { isDefault: true })).toBe(false);
    expect(isPipelineLocked("free", { isDefault: false })).toBe(true);
    expect(isPipelineLocked("pro", { isDefault: false })).toBe(false);
  });

  it("the owner holds one seat; later members beyond the limit are read-only", () => {
    // Free: 2 seats = owner + the first non-owner member (seat index 0).
    expect(isSeatReadOnly(2, 0)).toBe(false);
    expect(isSeatReadOnly(2, 1)).toBe(true);
    expect(isSeatReadOnly(10, 8)).toBe(false);
    expect(isSeatReadOnly(10, 9)).toBe(true);
  });

  it("read-only mode blocks data changes but not viewing or export", () => {
    expect(isWriteAction("record.create")).toBe(true);
    expect(isWriteAction("record.edit")).toBe(true);
    expect(isWriteAction("pipelines.manage")).toBe(true);
    expect(isWriteAction("record.view")).toBe(false);
    expect(isWriteAction("csv.export")).toBe(false);
  });

  it("days left are rounded up and never negative", () => {
    expect(daysLeft(new Date(now.getTime() + 13.2 * DAY), now)).toBe(14);
    expect(daysLeft(new Date(now.getTime() - DAY), now)).toBe(0);
  });
});
