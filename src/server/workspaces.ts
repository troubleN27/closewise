import "server-only";
import { and, asc, count, eq, like, lt, ne, or } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import { member, organization, session as sessionTable, subscriptions } from "@/db/schema";
import { pickAvailableSlug, slugify } from "@/lib/slug";

export type WorkspaceSummary = {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
  currency: string;
  role: string;
};

/** Workspaces the user is a member of, oldest first. */
export const listUserWorkspaces = cache(async (userId: string): Promise<WorkspaceSummary[]> => {
  return db
    .select({
      id: organization.id,
      name: organization.name,
      slug: organization.slug,
      logo: organization.logo,
      currency: organization.currency,
      role: member.role,
    })
    .from(member)
    .innerJoin(organization, eq(member.organizationId, organization.id))
    .where(eq(member.userId, userId))
    .orderBy(asc(member.createdAt));
});

/** The workspace with this slug, only if the user is a member; otherwise null. */
export const getUserWorkspace = cache(async (userId: string, slug: string) => {
  const [row] = await db
    .select({
      id: organization.id,
      name: organization.name,
      slug: organization.slug,
      logo: organization.logo,
      currency: organization.currency,
      isGuest: organization.isGuest,
      guestExpiresAt: organization.guestExpiresAt,
      role: member.role,
      memberId: member.id,
      memberCreatedAt: member.createdAt,
      subscriptionStatus: subscriptions.status,
      pastDueSince: subscriptions.pastDueSince,
    })
    .from(member)
    .innerJoin(organization, eq(member.organizationId, organization.id))
    .leftJoin(subscriptions, eq(subscriptions.organizationId, organization.id))
    .where(and(eq(member.userId, userId), eq(organization.slug, slug)))
    .limit(1);
  return row ?? null;
});

/**
 * 0-based place of a member among the workspace's non-owner members in join order
 * (ties broken by id) — decides read-only seats after a downgrade (SPEC §7.3).
 */
export const getSeatIndex = cache(async (organizationId: string, memberId: string, joinedAt: Date) => {
  const [row] = await db
    .select({ value: count() })
    .from(member)
    .where(
      and(
        eq(member.organizationId, organizationId),
        ne(member.role, "owner"),
        or(lt(member.createdAt, joinedAt), and(eq(member.createdAt, joinedAt), lt(member.id, memberId))),
      ),
    );
  return row?.value ?? 0;
});

/** Keeps Better Auth's active organization in sync with the workspace opened by URL. */
export async function syncActiveWorkspace(sessionId: string, organizationId: string) {
  await db
    .update(sessionTable)
    .set({ activeOrganizationId: organizationId })
    .where(eq(sessionTable.id, sessionId));
}

export async function generateUniqueSlug(name: string): Promise<string> {
  const base = slugify(name);
  const rows = await db
    .select({ slug: organization.slug })
    .from(organization)
    .where(or(eq(organization.slug, base), like(organization.slug, `${base}-%`)));
  return pickAvailableSlug(base, new Set(rows.map((row) => row.slug)));
}
