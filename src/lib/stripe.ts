import "server-only";
import Stripe from "stripe";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { subscriptions } from "@/db/schema";
import { hasLiveSubscription, type BillingInterval } from "@/lib/plans";

let client: Stripe | null = null;

/** Stripe client (secret key on the server only). Throws if billing is not configured. */
export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  client ??= new Stripe(key, { appInfo: { name: "Closewise" } });
  return client;
}

export function isStripeConfigured(): boolean {
  return Boolean(
    process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_PRO_MONTHLY && process.env.STRIPE_PRICE_PRO_YEARLY,
  );
}

export function priceIdFor(interval: BillingInterval): string {
  const id = interval === "year" ? process.env.STRIPE_PRICE_PRO_YEARLY : process.env.STRIPE_PRICE_PRO_MONTHLY;
  if (!id) throw new Error(`Stripe price for ${interval} is not set`);
  return id;
}

const toDate = (seconds: number | null | undefined) => (seconds ? new Date(seconds * 1000) : null);
const idOf = (value: string | { id: string } | null | undefined) =>
  typeof value === "string" ? value : (value?.id ?? null);

/** Subscription fields we store, derived from a Stripe Subscription object. */
export function subscriptionFields(sub: Stripe.Subscription) {
  const item = sub.items.data[0];
  const recurring = item?.price.recurring?.interval;
  return {
    status: sub.status,
    plan: hasLiveSubscription(sub.status) ? ("pro" as const) : ("free" as const),
    interval: recurring === "month" ? ("month" as const) : recurring === "year" ? ("year" as const) : null,
    stripeCustomerId: idOf(sub.customer),
    stripeSubscriptionId: sub.id,
    stripePriceId: item?.price.id ?? null,
    currentPeriodEnd: toDate(item?.current_period_end),
    trialEnd: toDate(sub.trial_end),
    // The portal may cancel "at period end" through either field, depending on its settings.
    cancelAtPeriodEnd: sub.cancel_at_period_end || sub.cancel_at !== null,
  };
}

export type SyncResult = { organizationId: string; previousStatus: string | null; status: string } | null;

/**
 * Re-reads the subscription from the Stripe API (the source of truth, SPEC §7.5) and stores it.
 * The workspace comes from the subscription metadata, the hint, or the stored customer id.
 */
export async function syncSubscription(subscriptionId: string, organizationHint?: string | null): Promise<SyncResult> {
  const sub = await getStripe().subscriptions.retrieve(subscriptionId);
  const fields = subscriptionFields(sub);

  let organizationId = sub.metadata?.organizationId || organizationHint || null;
  if (!organizationId && fields.stripeCustomerId) {
    const [row] = await db
      .select({ organizationId: subscriptions.organizationId })
      .from(subscriptions)
      .where(eq(subscriptions.stripeCustomerId, fields.stripeCustomerId))
      .limit(1);
    organizationId = row?.organizationId ?? null;
  }
  if (!organizationId) return null;

  return db.transaction(async (tx) => {
    const [current] = await tx
      .select({
        status: subscriptions.status,
        pastDueSince: subscriptions.pastDueSince,
        trialUsed: subscriptions.trialUsed,
        stripeSubscriptionId: subscriptions.stripeSubscriptionId,
      })
      .from(subscriptions)
      .where(eq(subscriptions.organizationId, organizationId))
      .for("update")
      .limit(1);
    if (!current) return null;
    // An event about an older, replaced subscription must not overwrite the current one.
    if (
      current.stripeSubscriptionId &&
      current.stripeSubscriptionId !== sub.id &&
      hasLiveSubscription(current.status) &&
      !hasLiveSubscription(sub.status)
    ) {
      return { organizationId, previousStatus: current.status, status: current.status ?? sub.status };
    }

    const pastDueSince = sub.status === "past_due" ? (current.pastDueSince ?? new Date()) : null;
    await tx
      .update(subscriptions)
      .set({
        ...fields,
        pastDueSince,
        trialUsed: current.trialUsed || sub.trial_end !== null,
      })
      .where(eq(subscriptions.organizationId, organizationId));
    return { organizationId, previousStatus: current.status, status: sub.status };
  });
}
