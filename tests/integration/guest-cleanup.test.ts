import { randomUUID } from "node:crypto";
import type Stripe from "stripe";
import { and, eq, inArray } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/db";
import { contacts, guestSignups, organization, session, stripeEvents, subscriptions, user } from "@/db/schema";
import { GUEST_EMAIL_DOMAIN } from "@/lib/auth-schema-options";
import { getStripe } from "@/lib/stripe";
import { GET } from "@/app/api/cron/guest-cleanup/route";
import { POST } from "@/app/api/stripe/webhook/route";
import { createGuestWorkspace } from "@/server/guest";
import { cleanupGuests } from "@/server/guest-cleanup";
import { startGuestSession } from "@/server/guest-actions";
import { cleanup, createUser, createWorkspace } from "./helpers";

vi.mock("@/emails", () => ({
  sendTrialStartedEmail: vi.fn(async () => {}),
  sendTrialEndingEmail: vi.fn(async () => {}),
  sendPaymentFailedEmail: vi.fn(async () => {}),
  sendInvitationEmail: vi.fn(async () => {}),
  sendVerificationEmail: vi.fn(async () => {}),
  sendResetPasswordEmail: vi.fn(async () => {}),
}));

const HOUR = 60 * 60 * 1000;
const createdUsers: string[] = [];
const createdOrganizations: string[] = [];

async function guestUser(createdAt = new Date()) {
  const [row] = await db
    .insert(user)
    .values({
      name: "Guest",
      email: `guest-${randomUUID()}@${GUEST_EMAIL_DOMAIN}`,
      emailVerified: false,
      isAnonymous: true,
      createdAt,
      updatedAt: createdAt,
    })
    .returning({ id: user.id });
  createdUsers.push(row.id);
  return row.id;
}

/** A guest workspace (created like the real one) whose expiry is moved by `expiresInMs`. */
async function guestWorkspace(expiresInMs: number, userCreatedAt = new Date(Date.now() - 2 * HOUR)) {
  const userId = await guestUser(userCreatedAt);
  const workspace = await createGuestWorkspace({ userId, locale: "en" });
  createdOrganizations.push(workspace.id);
  await db
    .update(organization)
    .set({ guestExpiresAt: new Date(Date.now() + expiresInMs) })
    .where(eq(organization.id, workspace.id));
  return { userId, ...workspace };
}

async function exists(table: typeof organization | typeof user, id: string) {
  return (await db.select({ id: table.id }).from(table).where(eq(table.id, id))).length === 1;
}

beforeAll(() => {
  process.env.STRIPE_SECRET_KEY ||= "sk_test_integration_dummy";
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await db.delete(organization).where(inArray(organization.id, createdOrganizations));
  await db.delete(user).where(inArray(user.id, createdUsers));
  await cleanup();
});

describe("guest cleanup (guest access SPEC §4)", () => {
  it("removes expired guest workspaces with their data, Stripe subscription and guest user", async () => {
    const cancel = vi.spyOn(getStripe().subscriptions, "cancel").mockResolvedValue({} as never);
    const expired = await guestWorkspace(-HOUR);
    const subscriptionId = `sub_guest_${randomUUID().slice(0, 8)}`;
    await db
      .update(subscriptions)
      .set({ plan: "pro", status: "trialing", stripeSubscriptionId: subscriptionId })
      .where(eq(subscriptions.organizationId, expired.id));
    await db.insert(session).values({
      token: randomUUID(),
      userId: expired.userId,
      expiresAt: new Date(Date.now() + 24 * HOUR),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const fresh = await guestWorkspace(23 * HOUR);
    const owner = await createUser("Regular");
    const regular = await createWorkspace("Regular", owner);

    const result = await cleanupGuests();

    expect(cancel).toHaveBeenCalledWith(subscriptionId);
    expect(result.subscriptionsCanceled).toBeGreaterThanOrEqual(1);
    expect(result.workspaces).toBeGreaterThanOrEqual(1);
    expect(await exists(organization, expired.id)).toBe(false);
    expect(await db.select().from(contacts).where(eq(contacts.organizationId, expired.id))).toHaveLength(0);
    expect(await db.select().from(subscriptions).where(eq(subscriptions.organizationId, expired.id))).toHaveLength(0);
    expect(await exists(user, expired.userId)).toBe(false);
    expect(await db.select().from(session).where(eq(session.userId, expired.userId))).toHaveLength(0);

    expect(await exists(organization, fresh.id)).toBe(true);
    expect(await exists(user, fresh.userId)).toBe(true);
    expect(await exists(organization, regular.id)).toBe(true);
    expect(await exists(user, owner.id)).toBe(true);
  });

  it("keeps a guest user that is still getting their workspace", async () => {
    const orphanOld = await guestUser(new Date(Date.now() - 2 * HOUR));
    const orphanNew = await guestUser(new Date());
    await cleanupGuests();
    expect(await exists(user, orphanOld)).toBe(false);
    expect(await exists(user, orphanNew)).toBe(true);
  });

  it("goes on when Stripe fails and counts the error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(getStripe().subscriptions, "cancel").mockRejectedValue(new Error("Stripe is down"));
    const expired = await guestWorkspace(-HOUR);
    await db
      .update(subscriptions)
      .set({ plan: "pro", status: "active", stripeSubscriptionId: `sub_guest_${randomUUID().slice(0, 8)}` })
      .where(eq(subscriptions.organizationId, expired.id));

    const result = await cleanupGuests();
    expect(result.stripeErrors).toBeGreaterThanOrEqual(1);
    expect(await exists(organization, expired.id)).toBe(false);
  });

  it("does not call Stripe for a finished subscription", async () => {
    const cancel = vi.spyOn(getStripe().subscriptions, "cancel").mockResolvedValue({} as never);
    const expired = await guestWorkspace(-HOUR);
    const subscriptionId = `sub_guest_${randomUUID().slice(0, 8)}`;
    await db
      .update(subscriptions)
      .set({ status: "canceled", stripeSubscriptionId: subscriptionId })
      .where(eq(subscriptions.organizationId, expired.id));
    await cleanupGuests();
    expect(cancel).not.toHaveBeenCalledWith(subscriptionId);
    expect(await exists(organization, expired.id)).toBe(false);
  });

  it("removes every guest workspace with `all`, never a regular one", async () => {
    const fresh = await guestWorkspace(23 * HOUR);
    const owner = await createUser("Kept");
    const regular = await createWorkspace("Kept", owner);
    await cleanupGuests({ all: true });
    expect(await exists(organization, fresh.id)).toBe(false);
    expect(await exists(organization, regular.id)).toBe(true);
  });

  it("drops guest sign-in counters older than two days", async () => {
    const now = new Date();
    const oldDay = new Date(now.getTime() - 5 * 24 * HOUR).toISOString().slice(0, 10);
    const today = now.toISOString().slice(0, 10);
    const key = `ip:cleanup-${randomUUID().slice(0, 8)}`;
    await db.insert(guestSignups).values([
      { day: oldDay, key, count: 3 },
      { day: today, key, count: 1 },
    ]);
    await cleanupGuests({ now });
    const rows = await db.select().from(guestSignups).where(eq(guestSignups.key, key));
    expect(rows.map((row) => row.day)).toEqual([today]);
    await db.delete(guestSignups).where(eq(guestSignups.key, key));
  });
});

describe("cron route GET /api/cron/guest-cleanup", () => {
  const call = (authorization?: string) =>
    GET(
      new Request("http://localhost/api/cron/guest-cleanup", {
        headers: authorization ? { authorization } : {},
      }),
    );

  it("answers 401 without the right secret and runs the cleanup with it", async () => {
    vi.stubEnv("CRON_SECRET", "cron-secret-for-integration-tests");
    try {
      expect((await call()).status).toBe(401);
      expect((await call("Bearer wrong-secret")).status).toBe(401);
      const response = await call("Bearer cron-secret-for-integration-tests");
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({
        workspaces: expect.any(Number),
        users: expect.any(Number),
        subscriptionsCanceled: expect.any(Number),
        stripeErrors: expect.any(Number),
      });
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("refuses to run when CRON_SECRET is not configured", async () => {
    vi.stubEnv("CRON_SECRET", "");
    try {
      expect((await call("Bearer ")).status).toBe(500);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe("Stripe webhook for a removed guest workspace", () => {
  const SECRET = "whsec_guest_cleanup_secret";

  it("is acknowledged and marked as processed", async () => {
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", SECRET);
    const removedOrganizationId = randomUUID();
    const subscriptionId = `sub_removed_${randomUUID().slice(0, 8)}`;
    vi.spyOn(getStripe().subscriptions, "retrieve").mockResolvedValue({
      id: subscriptionId,
      object: "subscription",
      status: "canceled",
      customer: "cus_removed",
      metadata: { organizationId: removedOrganizationId },
      trial_end: null,
      cancel_at_period_end: false,
      cancel_at: null,
      items: { object: "list", data: [{ id: "si_x", current_period_end: 0, price: { id: "price_x", recurring: { interval: "month" } } }] },
    } as unknown as Stripe.Response<Stripe.Subscription>);
    const payload = {
      id: `evt_removed_${randomUUID().slice(0, 8)}`,
      object: "event",
      type: "customer.subscription.deleted",
      data: { object: { id: subscriptionId } },
      created: Math.floor(Date.now() / 1000),
    };
    const body = JSON.stringify(payload);
    const signature = getStripe().webhooks.generateTestHeaderString({ payload: body, secret: SECRET });
    try {
      const response = await POST(
        new Request("http://localhost/api/stripe/webhook", { method: "POST", body, headers: { "stripe-signature": signature } }),
      );
      expect(response.status).toBe(200);
      expect(await db.select().from(stripeEvents).where(eq(stripeEvents.id, payload.id))).toHaveLength(1);
    } finally {
      await db.delete(stripeEvents).where(eq(stripeEvents.id, payload.id));
      vi.unstubAllEnvs();
    }
  });
});

describe("guest sign-in limits in the Server Action", () => {
  it("answers GUEST_LIMIT when today's guest sign-ins are used up", async () => {
    const today = new Date().toISOString().slice(0, 10);
    const [before] = await db
      .select({ count: guestSignups.count })
      .from(guestSignups)
      .where(and(eq(guestSignups.day, today), eq(guestSignups.key, "all")));
    const limit = Math.max(before?.count ?? 0, 1);
    await db
      .insert(guestSignups)
      .values({ day: today, key: "all", count: limit })
      .onConflictDoUpdate({ target: [guestSignups.day, guestSignups.key], set: { count: limit } });
    vi.stubEnv("GUEST_DAILY_LIMIT", String(limit));
    try {
      expect(await startGuestSession("ru")).toEqual({ ok: false, error: "GUEST_LIMIT" });
    } finally {
      vi.unstubAllEnvs();
      if (before) {
        await db
          .update(guestSignups)
          .set({ count: before.count })
          .where(and(eq(guestSignups.day, today), eq(guestSignups.key, "all")));
      } else {
        await db.delete(guestSignups).where(and(eq(guestSignups.day, today), eq(guestSignups.key, "all")));
      }
    }
  });
});
