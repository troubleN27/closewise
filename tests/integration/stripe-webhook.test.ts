import type Stripe from "stripe";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { stripeEvents } from "@/db/schema";
import { requireWorkspace } from "@/lib/access";
import { getStripe } from "@/lib/stripe";
import { POST } from "@/app/api/stripe/webhook/route";
import { sendPaymentFailedEmail, sendTrialEndingEmail, sendTrialStartedEmail } from "@/emails";
import { createPipeline } from "@/server/pipeline-actions";
import { cleanup, createUser, createWorkspace, setSubscription, signInAs, subscriptionRow, type TestUser } from "./helpers";

vi.mock("@/emails", () => ({
  sendTrialStartedEmail: vi.fn(async () => {}),
  sendTrialEndingEmail: vi.fn(async () => {}),
  sendPaymentFailedEmail: vi.fn(async () => {}),
  sendInvitationEmail: vi.fn(async () => {}),
  sendVerificationEmail: vi.fn(async () => {}),
  sendResetPasswordEmail: vi.fn(async () => {}),
}));

const SECRET = "whsec_integration_test_secret";
const DAY = 24 * 60 * 60;

/** A Stripe Subscription as `subscriptions.retrieve` returns it (only the fields we read). */
function fakeSubscription(
  id: string,
  organizationId: string,
  overrides: Partial<{ status: string; trial_end: number | null; cancel_at_period_end: boolean; interval: "month" | "year" }> = {},
) {
  const now = Math.floor(Date.now() / 1000);
  return {
    id,
    object: "subscription",
    status: overrides.status ?? "trialing",
    customer: "cus_test_1",
    metadata: { organizationId },
    trial_end: overrides.trial_end === undefined ? now + 14 * DAY : overrides.trial_end,
    cancel_at_period_end: overrides.cancel_at_period_end ?? false,
    cancel_at: null,
    items: {
      object: "list",
      data: [
        {
          id: "si_test",
          current_period_end: now + 30 * DAY,
          price: { id: "price_test_month", recurring: { interval: overrides.interval ?? "month" } },
        },
      ],
    },
  } as unknown as Stripe.Subscription;
}

let counter = 0;
function event(type: string, object: Record<string, unknown>, id = `evt_test_${Date.now()}_${counter++}`) {
  return { id, object: "event", type, data: { object }, created: Math.floor(Date.now() / 1000) };
}

async function deliver(payload: ReturnType<typeof event>, signature?: string) {
  const body = JSON.stringify(payload);
  const header = signature ?? getStripe().webhooks.generateTestHeaderString({ payload: body, secret: SECRET });
  return POST(new Request("http://localhost/api/stripe/webhook", { method: "POST", body, headers: { "stripe-signature": header } }));
}

describe("Stripe webhook (SPEC §7.5)", () => {
  let owner: TestUser;
  let ws: Awaited<ReturnType<typeof createWorkspace>>;
  let current: Stripe.Subscription;
  const subscriptionId = () => `sub_test_${ws.id.slice(0, 8)}`;

  beforeAll(() => {
    process.env.STRIPE_SECRET_KEY ||= "sk_test_integration_dummy";
    process.env.STRIPE_WEBHOOK_SECRET = SECRET;
    // The source of truth is `subscriptions.retrieve`; tests control what Stripe "returns".
    vi.spyOn(getStripe().subscriptions, "retrieve").mockImplementation((async () => current) as never);
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    owner = await createUser("Owner");
    ws = await createWorkspace("Billing", owner);
    current = fakeSubscription(subscriptionId(), ws.id);
  });

  afterEach(cleanup);

  it("rejects a missing or invalid signature", async () => {
    const payload = event("customer.subscription.updated", { id: subscriptionId() });
    expect((await deliver(payload, "t=1,v1=bad")).status).toBe(400);
    const unsigned = await POST(new Request("http://localhost/api/stripe/webhook", { method: "POST", body: "{}" }));
    expect(unsigned.status).toBe(400);
    expect((await subscriptionRow(ws.id))?.status).toBeNull();
  });

  it("checkout → trial: Pro, dates from the API, trial email once; a repeated event is not processed again", async () => {
    const completed = event("checkout.session.completed", {
      mode: "subscription",
      subscription: subscriptionId(),
      client_reference_id: ws.id,
    });
    const first = await deliver(completed);
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ received: true, duplicate: false });

    const row = await subscriptionRow(ws.id);
    expect(row).toMatchObject({
      plan: "pro",
      status: "trialing",
      interval: "month",
      stripeSubscriptionId: subscriptionId(),
      stripeCustomerId: "cus_test_1",
      stripePriceId: "price_test_month",
      trialUsed: true,
      cancelAtPeriodEnd: false,
      pastDueSince: null,
    });
    expect(row?.trialEnd).toBeInstanceOf(Date);
    expect(sendTrialStartedEmail).toHaveBeenCalledTimes(1);

    // Same event again: acknowledged, nothing processed.
    const again = await deliver(completed);
    expect(await again.json()).toEqual({ received: true, duplicate: true });
    expect(getStripe().subscriptions.retrieve).toHaveBeenCalledTimes(1);
    // A second event about the same trial does not send the email again.
    await deliver(event("customer.subscription.created", { id: subscriptionId() }));
    expect(sendTrialStartedEmail).toHaveBeenCalledTimes(1);

    signInAs(owner);
    expect((await createPipeline(ws.slug, { name: "Partners", locale: "en" })).ok).toBe(true);
  });

  it("status changes: active → past_due (grace kept) → paid → canceled at period end → deleted", async () => {
    current = fakeSubscription(subscriptionId(), ws.id, { status: "active", trial_end: null, interval: "year" });
    await deliver(event("customer.subscription.updated", { id: subscriptionId() }));
    expect(await subscriptionRow(ws.id)).toMatchObject({ status: "active", interval: "year", trialUsed: false });

    current = fakeSubscription(subscriptionId(), ws.id, { status: "past_due", trial_end: null });
    const invoice = { parent: { subscription_details: { subscription: subscriptionId() } }, attempt_count: 1 };
    await deliver(event("invoice.payment_failed", invoice));
    const pastDue = await subscriptionRow(ws.id);
    expect(pastDue?.status).toBe("past_due");
    expect(pastDue?.pastDueSince).toBeInstanceOf(Date);
    expect(sendPaymentFailedEmail).toHaveBeenCalledTimes(1);
    // A retry keeps the original start of the grace period and sends no second email.
    await deliver(event("invoice.payment_failed", { ...invoice, attempt_count: 2 }));
    expect((await subscriptionRow(ws.id))?.pastDueSince?.getTime()).toBe(pastDue?.pastDueSince?.getTime());
    expect(sendPaymentFailedEmail).toHaveBeenCalledTimes(1);
    signInAs(owner);
    expect((await requireWorkspace(ws.slug)).plan).toBe("pro");

    current = fakeSubscription(subscriptionId(), ws.id, { status: "active", trial_end: null });
    await deliver(event("invoice.paid", invoice));
    expect(await subscriptionRow(ws.id)).toMatchObject({ status: "active", pastDueSince: null });

    current = fakeSubscription(subscriptionId(), ws.id, { status: "active", trial_end: null, cancel_at_period_end: true });
    await deliver(event("customer.subscription.updated", { id: subscriptionId() }));
    expect(await subscriptionRow(ws.id)).toMatchObject({ status: "active", cancelAtPeriodEnd: true, plan: "pro" });

    current = fakeSubscription(subscriptionId(), ws.id, { status: "canceled", trial_end: null });
    await deliver(event("customer.subscription.deleted", { id: subscriptionId() }));
    expect(await subscriptionRow(ws.id)).toMatchObject({ status: "canceled", plan: "free" });
    expect((await requireWorkspace(ws.slug)).plan).toBe("free");
    expect(await createPipeline(ws.slug, { name: "Partners", locale: "en" })).toEqual({
      ok: false,
      error: "LIMIT_REACHED",
      details: { limit: "pipelines" },
    });
  });

  it("trial will end: emails the owner; past due over 7 days falls back to Free", async () => {
    await deliver(event("customer.subscription.trial_will_end", { id: subscriptionId() }));
    expect(sendTrialEndingEmail).toHaveBeenCalledTimes(1);

    await setSubscription(ws.id, { status: "past_due", pastDueSince: new Date(Date.now() - 8 * DAY * 1000) });
    signInAs(owner);
    expect((await requireWorkspace(ws.slug)).plan).toBe("free");
  });

  it("a failed processing is retried by the next delivery", async () => {
    const payload = event("customer.subscription.updated", { id: subscriptionId() });
    vi.mocked(getStripe().subscriptions.retrieve).mockRejectedValueOnce(new Error("Stripe is down"));
    const failed = await deliver(payload);
    expect(failed.status).toBe(500);
    expect(await db.select().from(stripeEvents).where(eq(stripeEvents.id, payload.id))).toHaveLength(0);

    const retried = await deliver(payload);
    expect(await retried.json()).toEqual({ received: true, duplicate: false });
    expect((await subscriptionRow(ws.id))?.status).toBe("trialing");
    await db.delete(stripeEvents).where(eq(stripeEvents.id, payload.id));
  });
});
