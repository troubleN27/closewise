import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { guestSignups, organization, user } from "@/db/schema";
import type { Locale } from "@/i18n/routing";
import { auth } from "@/lib/auth";
import { GUEST_PER_IP_DAILY_LIMIT, GUEST_TTL_MS, GUEST_WORKSPACE_NAME, guestDailyLimit } from "@/lib/guest";
import { seedSampleData } from "@/server/sample-data";

const GUEST_NAME: Record<Locale, string> = { ru: "Гость", en: "Guest" };

function utcDay(now: Date) {
  return now.toISOString().slice(0, 10);
}

/** The IP is stored only as a salted hash. */
function ipKey(ip: string) {
  const salt = process.env.BETTER_AUTH_SECRET ?? "";
  return `ip:${createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32)}`;
}

/** Atomically adds one to the counter unless it already reached `limit`; false when it did. */
async function increment(day: string, key: string, limit: number): Promise<boolean> {
  const rows = await db
    .insert(guestSignups)
    .values({ day, key, count: 1 })
    .onConflictDoUpdate({
      target: [guestSignups.day, guestSignups.key],
      set: { count: sql`${guestSignups.count} + 1` },
      setWhere: lt(guestSignups.count, limit),
    })
    .returning({ count: guestSignups.count });
  return rows.length > 0;
}

async function decrement(day: string, key: string) {
  await db
    .update(guestSignups)
    .set({ count: sql`greatest(${guestSignups.count} - 1, 0)` })
    .where(and(eq(guestSignups.day, day), eq(guestSignups.key, key)));
}

/**
 * Takes one guest sign-in from today's quota: 10 per IP and `GUEST_DAILY_LIMIT` (200) site-wide
 * (guest access SPEC §2). Returns false when either limit is reached.
 */
export async function consumeGuestQuota(ip: string, now: Date = new Date()): Promise<boolean> {
  const day = utcDay(now);
  const key = ipKey(ip);
  if (!(await increment(day, key, GUEST_PER_IP_DAILY_LIMIT))) return false;
  if (!(await increment(day, "all", guestDailyLimit()))) {
    await decrement(day, key);
    return false;
  }
  return true;
}

function guestSlug() {
  return `guest-${randomBytes(6).toString("base64url").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8)}`;
}

/**
 * Creates the guest's own workspace through the regular onboarding path (defaults hook,
 * standard pipeline, sample data), marks it as a guest workspace and makes the guest its owner.
 */
export async function createGuestWorkspace(params: { userId: string; locale: Locale; now?: Date }) {
  const now = params.now ?? new Date();
  // The defaults hook builds the pipeline in the user's language, so set it first.
  await db
    .update(user)
    .set({ locale: params.locale, name: GUEST_NAME[params.locale] })
    .where(eq(user.id, params.userId));

  const created = await auth.api.createOrganization({
    body: { name: GUEST_WORKSPACE_NAME, slug: guestSlug(), currency: "USD", userId: params.userId },
  });
  if (!created) throw new Error("Guest workspace was not created");

  try {
    await db
      .update(organization)
      .set({ isGuest: true, guestExpiresAt: new Date(now.getTime() + GUEST_TTL_MS) })
      .where(eq(organization.id, created.id));
    await seedSampleData({ organizationId: created.id, userId: params.userId, locale: params.locale, now });
  } catch (error) {
    // Never leave a half-made workspace behind: it would not be recognised as a guest one.
    await db.delete(organization).where(eq(organization.id, created.id));
    throw error;
  }
  return { id: created.id, slug: created.slug };
}
