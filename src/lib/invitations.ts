export type InvitationState = "active" | "used" | "canceled" | "expired";

/** What the accept page shows for an invitation with this status and expiry. */
export function invitationState(status: string, expiresAt: Date, now = new Date()): InvitationState {
  if (status === "accepted") return "used";
  if (status !== "pending") return "canceled";
  return expiresAt.getTime() <= now.getTime() ? "expired" : "active";
}
