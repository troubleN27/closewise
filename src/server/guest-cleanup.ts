import "server-only";
import { and, eq, inArray, lt, notExists } from "drizzle-orm";
import { db } from "@/db";
import { guestSignups, member, organization, subscriptions, user } from "@/db/schema";
import { getStripe } from "@/lib/stripe";

/** A guest user still waiting for their workspace must not be removed mid-creation. */
const ORPHAN_GRACE_MS = 60 * 60 * 1000;
/** Guest sign-in counters are kept for today and yesterday only. */
const COUNTER_DAYS = 2;
const FINISHED_STATUSES = ["canceled", "incomplete_expired"];

export type GuestCleanupResult = {
  workspaces: number;
  users: number;
  subscriptionsCanceled: number;
  stripeErrors: number;
};

/**
 * Removes expired guest workspaces with all their data, their Stripe subscriptions and the
 * guest users left without a workspace (guest access SPEC §4). `all` removes every guest
 * workspace regardless of its expiry (maintenance). Stripe errors are logged, never fatal.
 */
export async function cleanupGuests(options: { all?: boolean; now?: Date } = {}): Promise<GuestCleanupResult> {
  const now = options.now ?? new Date();
  const result: GuestCleanupResult = { workspaces: 0, users: 0, subscriptionsCanceled: 0, stripeErrors: 0 };

  const expired = await db
    .select({
      id: organization.id,
      subscriptionId: subscriptions.stripeSubscriptionId,
      status: subscriptions.status,
    })
    .from(organization)
    .leftJoin(subscriptions, eq(subscriptions.organizationId, organization.id))
    .where(
      options.all
        ? eq(organization.isGuest, true)
        : and(eq(organization.isGuest, true), lt(organization.guestExpiresAt, now)),
    );

  for (const workspace of expired) {
    if (workspace.subscriptionId && !FINISHED_STATUSES.includes(workspace.status ?? "")) {
      try {
        await getStripe().subscriptions.cancel(workspace.subscriptionId);
        result.subscriptionsCanceled += 1;
      } catch (error) {
        // An already canceled or missing subscription must not keep the data forever.
        result.stripeErrors += 1;
        console.error(`Guest cleanup: Stripe cancel failed for ${workspace.subscriptionId}`, error);
      }
    }
  }

  if (expired.length > 0) {
    // CRM data, members, invitations and the subscription row cascade from the organization.
    const deleted = await db
      .delete(organization)
      .where(and(inArray(organization.id, expired.map((workspace) => workspace.id)), eq(organization.isGuest, true)))
      .returning({ id: organization.id });
    result.workspaces = deleted.length;
  }

  const orphans = await db
    .delete(user)
    .where(
      and(
        eq(user.isAnonymous, true),
        lt(user.createdAt, new Date(now.getTime() - ORPHAN_GRACE_MS)),
        notExists(db.select({ id: member.id }).from(member).where(eq(member.userId, user.id))),
      ),
    )
    .returning({ id: user.id });
  result.users = orphans.length;

  const oldestDay = new Date(now.getTime() - COUNTER_DAYS * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  await db.delete(guestSignups).where(lt(guestSignups.day, oldestDay));

  return result;
}
