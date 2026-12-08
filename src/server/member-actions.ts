"use server";

import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { APIError } from "better-auth/api";
import { db } from "@/db";
import { invitation, member, session as sessionTable } from "@/db/schema";
import { auth } from "@/lib/auth";
import { ActionError, assertNotGuest, workspaceAction } from "@/lib/access";
import { canManageMember } from "@/lib/permissions";
import { inviteMemberSchema, memberRoleSchema, removeMemberSchema } from "@/lib/validations/settings";
import { findMember, findMemberByUser, invitationLink } from "@/server/members";
import { reassignMemberRecords } from "@/server/reassign";

function revalidateWorkspace() {
  revalidatePath("/[locale]/app/[workspace]", "layout");
}

function parse<T>(schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false } }, input: unknown): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new ActionError("VALIDATION");
  return parsed.data;
}

export async function inviteMember(slug: string, input: unknown) {
  return workspaceAction(slug, { action: "members.manage" }, async (ctx) => {
    assertNotGuest(ctx);
    const data = parse(inviteMemberSchema, input);
    try {
      const created = await auth.api.createInvitation({
        headers: await headers(),
        body: { email: data.email, role: data.role, organizationId: ctx.organizationId },
      });
      revalidateWorkspace();
      return { id: created.id, link: invitationLink(created.id) };
    } catch (error) {
      if (error instanceof APIError) {
        const code = String(error.body?.code ?? "generic");
        throw new ActionError(code, code === "LIMIT_REACHED" ? { limit: "members" } : undefined);
      }
      throw error;
    }
  });
}

export async function cancelInvitation(slug: string, invitationId: unknown) {
  return workspaceAction(slug, { action: "members.manage" }, async (ctx) => {
    assertNotGuest(ctx);
    if (typeof invitationId !== "string" || !/^[0-9a-f-]{36}$/i.test(invitationId)) throw new ActionError("NOT_FOUND");
    const updated = await db
      .update(invitation)
      .set({ status: "canceled" })
      .where(
        and(
          eq(invitation.id, invitationId),
          eq(invitation.organizationId, ctx.organizationId),
          eq(invitation.status, "pending"),
        ),
      )
      .returning({ id: invitation.id });
    if (updated.length === 0) throw new ActionError("NOT_FOUND");
    revalidateWorkspace();
  });
}

export async function updateMemberRole(slug: string, input: unknown) {
  return workspaceAction(slug, { action: "members.manage" }, async (ctx) => {
    assertNotGuest(ctx);
    const data = parse(memberRoleSchema, input);
    const target = await findMember(ctx, data.memberId);
    if (!target) throw new ActionError("NOT_FOUND");
    if (target.userId === ctx.userId) throw new ActionError("CANNOT_CHANGE_OWN_ROLE");
    if (!canManageMember(ctx.role, target.role)) throw new ActionError("FORBIDDEN");

    await db
      .update(member)
      .set({ role: data.role })
      .where(and(eq(member.id, target.id), eq(member.organizationId, ctx.organizationId)));
    revalidateWorkspace();
  });
}

/** Removes a member; their records move to the chosen colleague in the same transaction. */
export async function removeMember(slug: string, input: unknown) {
  return workspaceAction(slug, { action: "members.manage" }, async (ctx) => {
    assertNotGuest(ctx);
    const data = parse(removeMemberSchema, input);
    const target = await findMember(ctx, data.memberId);
    if (!target) throw new ActionError("NOT_FOUND");
    if (target.userId === ctx.userId) throw new ActionError("CANNOT_REMOVE_SELF");
    if (!canManageMember(ctx.role, target.role)) throw new ActionError("FORBIDDEN");

    const assignee = await findMemberByUser(ctx, data.reassignToUserId);
    if (!assignee || assignee.userId === target.userId) throw new ActionError("INVALID_REASSIGNEE");

    await removeMembership(ctx.organizationId, target, assignee.userId);
    revalidateWorkspace();
  });
}

/** Leaves the workspace; the member's records move to the owner. The owner cannot leave. */
export async function leaveWorkspace(slug: string) {
  return workspaceAction(slug, {}, async (ctx) => {
    if (ctx.role === "owner") throw new ActionError("OWNER_CANNOT_LEAVE");
    const self = await findMemberByUser(ctx, ctx.userId);
    if (!self) throw new ActionError("NOT_FOUND");

    const [owner] = await db
      .select({ userId: member.userId })
      .from(member)
      .where(and(eq(member.organizationId, ctx.organizationId), eq(member.role, "owner")))
      .limit(1);
    if (!owner) throw new ActionError("generic");

    await removeMembership(ctx.organizationId, self, owner.userId);
  });
}

async function removeMembership(
  organizationId: string,
  target: { id: string; userId: string },
  reassignToUserId: string,
) {
  await db.transaction(async (tx) => {
    await reassignMemberRecords(tx, { organizationId, fromUserId: target.userId, toUserId: reassignToUserId });
    await tx.delete(member).where(and(eq(member.id, target.id), eq(member.organizationId, organizationId)));
    await tx
      .update(sessionTable)
      .set({ activeOrganizationId: null })
      .where(and(eq(sessionTable.userId, target.userId), eq(sessionTable.activeOrganizationId, organizationId)));
  });
}
