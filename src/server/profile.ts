import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { account } from "@/db/schema";
import { listSharedOwnedWorkspaces } from "@/server/account-deletion";

/** Whether the user can sign in with a password, and which workspaces block account deletion. */
export async function getProfileSecurity(userId: string) {
  const [credential, sharedOwned] = await Promise.all([
    db
      .select({ id: account.id })
      .from(account)
      .where(and(eq(account.userId, userId), eq(account.providerId, "credential")))
      .limit(1),
    listSharedOwnedWorkspaces(userId),
  ]);
  return { hasPassword: credential.length > 0, sharedOwned };
}
