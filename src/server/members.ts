import "server-only";
import { and, asc, desc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { invitation, member, organization, user } from "@/db/schema";
import type { WorkspaceContext } from "@/lib/access";
import { invitationState } from "@/lib/invitations";
import { toRole } from "@/lib/permissions";

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

/**
 * The copyable invitation link. It has no locale prefix: the invitee lands on their browser language.
 * (The email link uses the inviter's language, PRD §11.)
 */
export function invitationLink(invitationId: string) {
  return `${appUrl}/accept-invitation/${invitationId}`;
}

export async function listMembers(ctx: WorkspaceContext) {
  const rows = await db
    .select({
      id: member.id,
      userId: member.userId,
      role: member.role,
      joinedAt: member.createdAt,
      name: user.name,
      email: user.email,
      image: user.image,
    })
    .from(member)
    .innerJoin(user, eq(member.userId, user.id))
    .where(eq(member.organizationId, ctx.organizationId))
    .orderBy(asc(member.createdAt));
  return rows.map((row) => ({ ...row, role: toRole(row.role) }));
}
export type MemberRow = Awaited<ReturnType<typeof listMembers>>[number];

/** Pending, not yet expired invitations. */
export async function listPendingInvitations(ctx: WorkspaceContext) {
  const rows = await db
    .select({
      id: invitation.id,
      email: invitation.email,
      role: invitation.role,
      expiresAt: invitation.expiresAt,
      createdAt: invitation.createdAt,
    })
    .from(invitation)
    .where(
      and(
        eq(invitation.organizationId, ctx.organizationId),
        eq(invitation.status, "pending"),
        gt(invitation.expiresAt, new Date()),
      ),
    )
    .orderBy(desc(invitation.createdAt));
  return rows.map((row) => ({ ...row, role: toRole(row.role), link: invitationLink(row.id) }));
}
export type InvitationRow = Awaited<ReturnType<typeof listPendingInvitations>>[number];

export async function findMember(ctx: WorkspaceContext, memberId: string) {
  const [row] = await db
    .select({ id: member.id, userId: member.userId, role: member.role })
    .from(member)
    .where(and(eq(member.id, memberId), eq(member.organizationId, ctx.organizationId)))
    .limit(1);
  return row ? { ...row, role: toRole(row.role) } : null;
}

export async function findMemberByUser(ctx: WorkspaceContext, userId: string) {
  const [row] = await db
    .select({ id: member.id, userId: member.userId, role: member.role })
    .from(member)
    .where(and(eq(member.userId, userId), eq(member.organizationId, ctx.organizationId)))
    .limit(1);
  return row ? { ...row, role: toRole(row.role) } : null;
}

/** Public details of an invitation for the accept page (the id is an unguessable uuid). */
export async function getInvitationDetails(invitationId: string) {
  const [row] = await db
    .select({
      id: invitation.id,
      email: invitation.email,
      role: invitation.role,
      status: invitation.status,
      expiresAt: invitation.expiresAt,
      workspaceName: organization.name,
      workspaceSlug: organization.slug,
      workspaceLogo: organization.logo,
      inviterName: user.name,
    })
    .from(invitation)
    .innerJoin(organization, eq(invitation.organizationId, organization.id))
    .innerJoin(user, eq(invitation.inviterId, user.id))
    .where(eq(invitation.id, invitationId))
    .limit(1);
  return row ? { ...row, role: toRole(row.role), state: invitationState(row.status, row.expiresAt) } : null;
}

/** Members as owner choices for CRM forms and filters. */
export async function listMemberOptions(ctx: WorkspaceContext) {
  const rows = await db
    .select({ userId: member.userId, name: user.name })
    .from(member)
    .innerJoin(user, eq(member.userId, user.id))
    .where(eq(member.organizationId, ctx.organizationId))
    .orderBy(asc(user.name));
  return rows;
}
