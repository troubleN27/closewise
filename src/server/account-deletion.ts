import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { member, organization } from "@/db/schema";

/** Workspaces the user owns, with the number of other members in each. */
async function ownedWorkspaces(userId: string) {
  return db
    .select({
      id: organization.id,
      name: organization.name,
      others: sql<number>`(
        select count(*)::int from ${member} m
        where m.organization_id = ${organization.id} and m.user_id <> ${userId}
      )`,
    })
    .from(member)
    .innerJoin(organization, eq(member.organizationId, organization.id))
    .where(and(eq(member.userId, userId), eq(member.role, "owner")));
}

/** Names of workspaces the user owns together with other members: they block account deletion. */
export async function listSharedOwnedWorkspaces(userId: string) {
  return (await ownedWorkspaces(userId)).filter((row) => row.others > 0).map((row) => row.name);
}

/** Workspaces where the user is the only member are deleted with the account. */
export async function deleteSoloWorkspaces(userId: string) {
  const solo = (await ownedWorkspaces(userId)).filter((row) => row.others === 0).map((row) => row.id);
  if (solo.length === 0) return;
  await db.delete(organization).where(inArray(organization.id, solo));
}
