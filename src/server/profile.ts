import "server-only";
import { listSharedOwnedWorkspaces } from "@/server/account-deletion";

/** Workspaces that block account deletion (the user owns them and they have other members). */
export async function getProfileSecurity(userId: string) {
  return { sharedOwned: await listSharedOwnedWorkspaces(userId) };
}
