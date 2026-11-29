import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { pipelines } from "@/db/schema";
import { eq } from "drizzle-orm";
import { cancelInvitation, inviteMember, leaveWorkspace, removeMember, updateMemberRole } from "@/server/member-actions";
import { deleteWorkspace, updateWorkspace } from "@/server/settings-actions";
import {
  addMember,
  cleanup,
  createInvitation,
  createUser,
  createWorkspace,
  invitationStatus,
  memberRole,
  pipelineCreator,
  signInAs,
  workspaceName,
  type TestUser,
} from "./helpers";

/** SPEC §4.2: role restrictions are enforced by the Server Actions, not only hidden in the UI. */
describe("role restrictions", () => {
  let owner: TestUser;
  let admin: TestUser;
  let member: TestUser;
  let ws: Awaited<ReturnType<typeof createWorkspace>>;
  let adminId: string;
  let memberId: string;
  let invitationId: string;

  beforeEach(async () => {
    [owner, admin, member] = await Promise.all([createUser("Owner"), createUser("Admin"), createUser("Member")]);
    ws = await createWorkspace("Gamma", owner);
    adminId = (await addMember(ws.id, admin, "admin")).id;
    memberId = (await addMember(ws.id, member, "member")).id;
    invitationId = (await createInvitation(ws.id, owner, "guest@closewise.test")).id;
  });

  afterEach(cleanup);

  it("a member cannot manage the team or settings", async () => {
    signInAs(member);
    const forbidden = { ok: false, error: "FORBIDDEN" };
    expect(await inviteMember(ws.slug, { email: "x@closewise.test", role: "member" })).toEqual(forbidden);
    expect(await updateMemberRole(ws.slug, { memberId: adminId, role: "member" })).toEqual(forbidden);
    expect(await removeMember(ws.slug, { memberId: adminId, reassignToUserId: member.id })).toEqual(forbidden);
    expect(await cancelInvitation(ws.slug, invitationId)).toEqual(forbidden);
    expect(await updateWorkspace(ws.slug, { name: "Renamed", currency: "EUR" })).toEqual(forbidden);
    expect(await deleteWorkspace(ws.slug, { confirmName: "Gamma" })).toEqual(forbidden);

    expect(await memberRole(ws.id, admin.id)).toBe("admin");
    expect(await invitationStatus(invitationId)).toBe("pending");
    expect(await workspaceName(ws.id)).toBe("Gamma");
  });

  it("an admin cannot touch the owner, own role or delete the workspace", async () => {
    signInAs(admin);
    expect(await updateMemberRole(ws.slug, { memberId: ws.ownerMemberId, role: "member" })).toEqual({
      ok: false,
      error: "FORBIDDEN",
    });
    expect(await removeMember(ws.slug, { memberId: ws.ownerMemberId, reassignToUserId: admin.id })).toEqual({
      ok: false,
      error: "FORBIDDEN",
    });
    expect(await updateMemberRole(ws.slug, { memberId: adminId, role: "member" })).toEqual({
      ok: false,
      error: "CANNOT_CHANGE_OWN_ROLE",
    });
    expect(await deleteWorkspace(ws.slug, { confirmName: "Gamma" })).toEqual({ ok: false, error: "FORBIDDEN" });
    expect(await memberRole(ws.id, owner.id)).toBe("owner");
  });

  it("nobody can grant the owner role", async () => {
    signInAs(owner);
    expect(await updateMemberRole(ws.slug, { memberId, role: "owner" })).toEqual({ ok: false, error: "VALIDATION" });
    expect(await memberRole(ws.id, member.id)).toBe("member");
  });

  it("an admin manages members, invitations and settings", async () => {
    signInAs(admin);
    expect(await updateMemberRole(ws.slug, { memberId, role: "admin" })).toEqual({ ok: true, data: undefined });
    expect(await memberRole(ws.id, member.id)).toBe("admin");

    expect(await cancelInvitation(ws.slug, invitationId)).toEqual({ ok: true, data: undefined });
    expect(await invitationStatus(invitationId)).toBe("canceled");

    expect(await updateWorkspace(ws.slug, { name: "Gamma Studio", currency: "EUR" })).toEqual({ ok: true, data: undefined });
    expect(await workspaceName(ws.id)).toBe("Gamma Studio");
  });

  it("removing a member reassigns their records to the chosen colleague", async () => {
    await db.update(pipelines).set({ createdBy: member.id }).where(eq(pipelines.id, ws.pipelineId));
    signInAs(owner);
    // Records cannot be "reassigned" to the member being removed.
    expect(await removeMember(ws.slug, { memberId, reassignToUserId: member.id })).toEqual({
      ok: false,
      error: "INVALID_REASSIGNEE",
    });
    expect(await removeMember(ws.slug, { memberId, reassignToUserId: admin.id })).toEqual({ ok: true, data: undefined });
    expect(await memberRole(ws.id, member.id)).toBeNull();
    expect(await pipelineCreator(ws.pipelineId)).toBe(admin.id);
  });

  it("a member can leave; their records move to the owner; the owner cannot leave", async () => {
    await db.update(pipelines).set({ createdBy: member.id }).where(eq(pipelines.id, ws.pipelineId));
    signInAs(member);
    expect(await leaveWorkspace(ws.slug)).toEqual({ ok: true, data: undefined });
    expect(await memberRole(ws.id, member.id)).toBeNull();
    expect(await pipelineCreator(ws.pipelineId)).toBe(owner.id);

    signInAs(owner);
    expect(await leaveWorkspace(ws.slug)).toEqual({ ok: false, error: "OWNER_CANNOT_LEAVE" });
  });

  it("the owner deletes the workspace only with the exact name", async () => {
    signInAs(owner);
    expect(await deleteWorkspace(ws.slug, { confirmName: "gamma" })).toEqual({ ok: false, error: "CONFIRM_NAME_MISMATCH" });
    expect(await workspaceName(ws.id)).toBe("Gamma");
    expect(await deleteWorkspace(ws.slug, { confirmName: "Gamma" })).toEqual({ ok: true, data: undefined });
    expect(await workspaceName(ws.id)).toBeNull();
  });
});
