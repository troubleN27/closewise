/**
 * Plans and limits (SPEC §7.1–7.2). Pure module: one source of data for limits on the server,
 * the billing page and (Stage 7) the pricing table on the site.
 */
export type PlanId = "free" | "pro";

export type PlanLimits = {
  members: number;
  contacts: number;
  pipelines: number;
  openDeals: number;
  csvImport: boolean;
  advancedReports: boolean;
};

export const PLANS: Record<PlanId, PlanLimits> = {
  free: { members: 2, contacts: 250, pipelines: 1, openDeals: 50, csvImport: false, advancedReports: false },
  pro: {
    members: 10,
    contacts: Infinity,
    pipelines: Infinity,
    openDeals: Infinity,
    csvImport: true,
    advancedReports: true,
  },
};

/** Pro prices in USD (the Stripe Price objects are created by `npm run stripe:setup`). */
export const PRO_PRICES = { month: 29, year: 290 } as const;
export type BillingInterval = keyof typeof PRO_PRICES;
export const BILLING_INTERVALS = ["month", "year"] as const satisfies readonly BillingInterval[];

export const TRIAL_DAYS = 14;
/** A failed payment keeps Pro for this long before the workspace falls back to Free. */
export const PAST_DUE_GRACE_DAYS = 7;

export const LIMIT_KINDS = ["members", "contacts", "pipelines", "openDeals"] as const;
export type LimitKind = (typeof LIMIT_KINDS)[number];

export type SubscriptionState = {
  status: string | null;
  pastDueSince: Date | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Effective plan (SPEC §7.2): Pro while the Stripe subscription is trialing or active, or
 * past due for less than 7 days; Free otherwise.
 */
export function effectivePlan(sub: SubscriptionState | null, now: Date = new Date()): PlanId {
  if (!sub?.status) return "free";
  if (sub.status === "trialing" || sub.status === "active") return "pro";
  if (sub.status === "past_due") {
    // Without a recorded start the grace period counts from now (the webhook sets it on the first failure).
    const since = sub.pastDueSince ?? now;
    return now.getTime() - since.getTime() < PAST_DUE_GRACE_DAYS * DAY_MS ? "pro" : "free";
  }
  return "free";
}

/** Stripe statuses that mean the workspace has a live subscription (the portal manages it). */
export function hasLiveSubscription(status: string | null): boolean {
  return status === "trialing" || status === "active" || status === "past_due" || status === "unpaid";
}

/** On Free only the default pipeline is editable; others stay view-only (SPEC §7.3). */
export function isPipelineLocked(plan: PlanId, pipeline: { isDefault: boolean }): boolean {
  return plan === "free" && !pipeline.isDefault;
}

/**
 * Read-only mode after a downgrade (SPEC §7.3): the owner always keeps a seat, the rest are
 * granted in join order; `seatIndex` is the member's 0-based place among non-owners.
 */
export function isSeatReadOnly(limit: number, seatIndex: number): boolean {
  return seatIndex >= limit - 1;
}

/** Whole days left until `end` (rounded up), never negative. */
export function daysLeft(end: Date, now: Date = new Date()): number {
  return Math.max(0, Math.ceil((end.getTime() - now.getTime()) / DAY_MS));
}
