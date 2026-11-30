import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { subscriptions } from "@/db/schema";

export type BillingState = {
  status: string | null;
  interval: "month" | "year" | null;
  currentPeriodEnd: Date | null;
  trialEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  pastDueSince: Date | null;
  trialUsed: boolean;
  hasCustomer: boolean;
};

/** Stored subscription of a workspace (the caller has already checked access). */
export async function getBillingState(organizationId: string): Promise<BillingState> {
  const [row] = await db
    .select({
      status: subscriptions.status,
      interval: subscriptions.interval,
      currentPeriodEnd: subscriptions.currentPeriodEnd,
      trialEnd: subscriptions.trialEnd,
      cancelAtPeriodEnd: subscriptions.cancelAtPeriodEnd,
      pastDueSince: subscriptions.pastDueSince,
      trialUsed: subscriptions.trialUsed,
      stripeCustomerId: subscriptions.stripeCustomerId,
    })
    .from(subscriptions)
    .where(eq(subscriptions.organizationId, organizationId))
    .limit(1);
  return {
    status: row?.status ?? null,
    interval: row?.interval ?? null,
    currentPeriodEnd: row?.currentPeriodEnd ?? null,
    trialEnd: row?.trialEnd ?? null,
    cancelAtPeriodEnd: row?.cancelAtPeriodEnd ?? false,
    pastDueSince: row?.pastDueSince ?? null,
    trialUsed: row?.trialUsed ?? false,
    hasCustomer: Boolean(row?.stripeCustomerId),
  };
}
