"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { subscriptions } from "@/db/schema";
import { locales } from "@/i18n/routing";
import { ActionError, workspaceAction, type WorkspaceContext } from "@/lib/access";
import { BILLING_INTERVALS, hasLiveSubscription, TRIAL_DAYS } from "@/lib/plans";
import { getStripe, isStripeConfigured, priceIdFor } from "@/lib/stripe";
import { getSession } from "@/server/session";
import { getBillingState } from "@/server/billing";

const appUrl = () => process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

const checkoutSchema = z.object({ interval: z.enum(BILLING_INTERVALS), locale: z.enum(locales) });
const portalSchema = z.object({ locale: z.enum(locales) });

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new ActionError("VALIDATION");
  return parsed.data;
}

function billingUrl(ctx: WorkspaceContext, locale: string, query = "") {
  return `${appUrl()}/${locale}/app/${ctx.slug}/settings/billing${query}`;
}

function assertConfigured() {
  if (!isStripeConfigured()) throw new ActionError("BILLING_UNAVAILABLE");
}

/** The workspace's Stripe Customer, created on first use with `metadata.organizationId` (SPEC §7.4). */
async function ensureCustomer(ctx: WorkspaceContext): Promise<string> {
  const [row] = await db
    .select({ customerId: subscriptions.stripeCustomerId })
    .from(subscriptions)
    .where(eq(subscriptions.organizationId, ctx.organizationId))
    .limit(1);
  if (row?.customerId) return row.customerId;

  const session = await getSession();
  const customer = await getStripe().customers.create(
    {
      name: ctx.name,
      // Guests have a placeholder address that must not reach Stripe.
      email: ctx.isGuest ? undefined : session?.user.email,
      metadata: { organizationId: ctx.organizationId },
    },
    { idempotencyKey: `customer-${ctx.organizationId}` },
  );
  await db
    .insert(subscriptions)
    .values({ organizationId: ctx.organizationId, stripeCustomerId: customer.id })
    .onConflictDoUpdate({ target: subscriptions.organizationId, set: { stripeCustomerId: customer.id } });
  return customer.id;
}

/** Stripe Checkout for Pro (owner only). The 14-day trial is granted once per workspace. */
export async function createCheckoutSession(slug: string, input: unknown) {
  return workspaceAction(slug, { action: "billing.manage" }, async (ctx) => {
    const { interval, locale } = parse(checkoutSchema, input);
    assertConfigured();
    const billing = await getBillingState(ctx.organizationId);
    if (hasLiveSubscription(billing.status)) throw new ActionError("ALREADY_SUBSCRIBED");

    const customer = await ensureCustomer(ctx);
    const session = await getStripe().checkout.sessions.create({
      mode: "subscription",
      customer,
      client_reference_id: ctx.organizationId,
      line_items: [{ price: priceIdFor(interval), quantity: 1 }],
      subscription_data: {
        metadata: { organizationId: ctx.organizationId },
        ...(billing.trialUsed ? {} : { trial_period_days: TRIAL_DAYS }),
      },
      locale,
      success_url: billingUrl(ctx, locale, "?checkout=success"),
      cancel_url: billingUrl(ctx, locale, "?checkout=canceled"),
    });
    if (!session.url) throw new ActionError("generic");
    return { url: session.url };
  });
}

/** Stripe Customer Portal: interval, card, cancellation and invoices (owner only). */
export async function createPortalSession(slug: string, input: unknown) {
  return workspaceAction(slug, { action: "billing.manage" }, async (ctx) => {
    const { locale } = parse(portalSchema, input);
    assertConfigured();
    const billing = await getBillingState(ctx.organizationId);
    if (!billing.hasCustomer) throw new ActionError("NO_SUBSCRIPTION");
    const customer = await ensureCustomer(ctx);
    const portal = await getStripe().billingPortal.sessions.create({
      customer,
      locale,
      return_url: billingUrl(ctx, locale),
    });
    return { url: portal.url };
  });
}
