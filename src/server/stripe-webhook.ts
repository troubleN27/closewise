import "server-only";
import type Stripe from "stripe";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { member, organization, stripeEvents, subscriptions, user } from "@/db/schema";
import { sendPaymentFailedEmail, sendTrialEndingEmail, sendTrialStartedEmail } from "@/emails";
import { toLocale } from "@/i18n/routing";
import { syncSubscription, type SyncResult } from "@/lib/stripe";

/** Events handled by the webhook (SPEC §7.5); others are acknowledged and ignored. */
export const HANDLED_EVENTS = [
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.paid",
  "invoice.payment_failed",
  "customer.subscription.trial_will_end",
] as const;

const appUrl = () => process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const idOf = (value: string | { id: string } | null | undefined) =>
  typeof value === "string" ? value : (value?.id ?? null);

function invoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  return idOf(invoice.parent?.subscription_details?.subscription);
}

async function findOwner(organizationId: string) {
  const [row] = await db
    .select({
      email: user.email,
      name: user.name,
      locale: user.locale,
      workspaceName: organization.name,
      slug: organization.slug,
    })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .innerJoin(organization, eq(organization.id, member.organizationId))
    .where(and(eq(member.organizationId, organizationId), eq(member.role, "owner")))
    .limit(1);
  return row ?? null;
}

type OwnerEmail = "trialStarted" | "trialEnding" | "paymentFailed";

async function emailOwner(organizationId: string, kind: OwnerEmail) {
  const owner = await findOwner(organizationId);
  if (!owner) return;
  const locale = toLocale(owner.locale);
  const url = `${appUrl()}/${locale}/app/${owner.slug}/settings/billing`;
  const base = { to: owner.email, name: owner.name, workspaceName: owner.workspaceName, url, locale };
  if (kind === "paymentFailed") return sendPaymentFailedEmail(base);

  const [sub] = await db
    .select({ trialEnd: subscriptions.trialEnd })
    .from(subscriptions)
    .where(eq(subscriptions.organizationId, organizationId))
    .limit(1);
  const date = sub?.trialEnd
    ? new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(sub.trialEnd)
    : "";
  return kind === "trialStarted" ? sendTrialStartedEmail({ ...base, date }) : sendTrialEndingEmail({ ...base, date });
}

/** Emails must not fail the webhook: Stripe would retry and the data is already in sync. */
async function safeEmail(organizationId: string | undefined, kind: OwnerEmail) {
  if (!organizationId) return;
  try {
    await emailOwner(organizationId, kind);
  } catch (error) {
    console.error(`Billing email ${kind} failed`, error);
  }
}

const startedTrial = (result: SyncResult) =>
  result !== null && result.status === "trialing" && result.previousStatus !== "trialing";

/** Applies one verified Stripe event. Subscription state always comes from `subscriptions.retrieve`. */
export async function applyStripeEvent(event: Stripe.Event): Promise<void> {
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      const subscriptionId = idOf(session.subscription);
      if (session.mode !== "subscription" || !subscriptionId) return;
      const result = await syncSubscription(subscriptionId, session.client_reference_id);
      if (startedTrial(result)) await safeEmail(result?.organizationId, "trialStarted");
      return;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const result = await syncSubscription(event.data.object.id);
      if (startedTrial(result)) await safeEmail(result?.organizationId, "trialStarted");
      return;
    }
    case "customer.subscription.trial_will_end": {
      const result = await syncSubscription(event.data.object.id);
      await safeEmail(result?.organizationId, "trialEnding");
      return;
    }
    case "invoice.paid": {
      const subscriptionId = invoiceSubscriptionId(event.data.object);
      if (subscriptionId) await syncSubscription(subscriptionId);
      return;
    }
    case "invoice.payment_failed": {
      const invoice = event.data.object;
      const subscriptionId = invoiceSubscriptionId(invoice);
      if (!subscriptionId) return;
      const result = await syncSubscription(subscriptionId);
      // One email per failed invoice, not one per automatic retry.
      if ((invoice.attempt_count ?? 1) <= 1) await safeEmail(result?.organizationId, "paymentFailed");
      return;
    }
    default:
      return;
  }
}

/**
 * Idempotent processing (SPEC §7.5): the event id is recorded first; a repeated delivery is
 * acknowledged without processing. If processing fails the record is removed so Stripe's retry runs it.
 */
export async function processStripeEvent(event: Stripe.Event): Promise<"processed" | "duplicate"> {
  const inserted = await db
    .insert(stripeEvents)
    .values({ id: event.id, type: event.type })
    .onConflictDoNothing()
    .returning({ id: stripeEvents.id });
  if (inserted.length === 0) return "duplicate";
  try {
    await applyStripeEvent(event);
    return "processed";
  } catch (error) {
    await db.delete(stripeEvents).where(eq(stripeEvents.id, event.id));
    throw error;
  }
}
