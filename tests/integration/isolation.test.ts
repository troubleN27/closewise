import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AccessError, requireWorkspace, requireWorkspacePage } from "@/lib/access";
import { cancelInvitation, inviteMember, leaveWorkspace, removeMember, updateMemberRole } from "@/server/member-actions";
import { listMembers, listPendingInvitations } from "@/server/members";
import { deleteWorkspace, updateWorkspace } from "@/server/settings-actions";
import {
  addMember,
  cleanup,
  createInvitation,
  createUser,
  createWorkspace,
  invitationStatus,
  memberRole,
  signInAs,
  workspaceName,
  type TestUser,
} from "./helpers";

/**
 * PRD §13: a user never reads or changes another workspace's data —
 * neither through pages (server loads) nor through Server Actions with foreign IDs.
 */
describe("workspace isolation", () => {
  let ownerA: TestUser;
  let memberA: TestUser;
  let ownerB: TestUser;
  let memberB: TestUser;
  let a: Awaited<ReturnType<typeof createWorkspace>>;
  let b: Awaited<ReturnType<typeof createWorkspace>>;
  let memberAId: string;
  let memberBId: string;
  let invitationA: string;
  let invitationB: string;

  beforeAll(async () => {
    [ownerA, memberA, ownerB, memberB] = await Promise.all([
      createUser("OwnerA"),
      createUser("MemberA"),
      createUser("OwnerB"),
      createUser("MemberB"),
    ]);
    [a, b] = await Promise.all([createWorkspace("Alpha", ownerA), createWorkspace("Beta", ownerB)]);
    memberAId = (await addMember(a.id, memberA, "member")).id;
    memberBId = (await addMember(b.id, memberB, "member")).id;
    invitationA = (await createInvitation(a.id, ownerA, "guest-a@closewise.test")).id;
    invitationB = (await createInvitation(b.id, ownerB, "guest-b@closewise.test")).id;
  });

  afterAll(cleanup);

  describe("server loads", () => {
    it("rejects a workspace the user is not a member of with NOT_FOUND", async () => {
      signInAs(ownerA);
      await expect(requireWorkspace(b.slug)).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(requireWorkspace(a.slug)).resolves.toMatchObject({ organizationId: a.id, role: "owner" });
    });

    it("renders 404 for foreign workspace pages", async () => {
      signInAs(memberA);
      await expect(requireWorkspacePage("en", b.slug)).rejects.toThrow("NEXT_NOT_FOUND");
    });

    it("requires a session", async () => {
      signInAs(null);
      await expect(requireWorkspace(a.slug)).rejects.toBeInstanceOf(AccessError);
      await expect(requireWorkspacePage("en", a.slug)).rejects.toThrow(/NEXT_REDIRECT:\/en\/sign-in/);
    });

    it("lists only the current workspace's members and invitations", async () => {
      signInAs(ownerA);
      const ctx = await requireWorkspace(a.slug);
      const members = await listMembers(ctx);
      expect(members.map((m) => m.userId).sort()).toEqual([ownerA.id, memberA.id].sort());
      const invitations = await listPendingInvitations(ctx);
      expect(invitations.map((i) => i.id)).toEqual([invitationA]);
    });
  });

  describe("server actions with foreign workspace or IDs", () => {
    it("cannot change roles in another workspace", async () => {
      signInAs(ownerA);
      expect(await updateMemberRole(a.slug, { memberId: memberBId, role: "admin" })).toEqual({ ok: false, error: "NOT_FOUND" });
      expect(await updateMemberRole(b.slug, { memberId: memberBId, role: "admin" })).toEqual({ ok: false, error: "NOT_FOUND" });
      expect(await memberRole(b.id, memberB.id)).toBe("member");
    });

    it("cannot remove a member of another workspace", async () => {
      signInAs(ownerA);
      expect(await removeMember(a.slug, { memberId: memberBId, reassignToUserId: ownerA.id })).toEqual({
        ok: false,
        error: "NOT_FOUND",
      });
      expect(await removeMember(b.slug, { memberId: memberBId, reassignToUserId: ownerA.id })).toEqual({
        ok: false,
        error: "NOT_FOUND",
      });
      expect(await memberRole(b.id, memberB.id)).toBe("member");
    });

    it("cannot reassign records to a user from another workspace", async () => {
      signInAs(ownerA);
      expect(await removeMember(a.slug, { memberId: memberAId, reassignToUserId: ownerB.id })).toEqual({
        ok: false,
        error: "INVALID_REASSIGNEE",
      });
      expect(await memberRole(a.id, memberA.id)).toBe("member");
    });

    it("cannot revoke another workspace's invitation", async () => {
      signInAs(ownerA);
      expect(await cancelInvitation(a.slug, invitationB)).toEqual({ ok: false, error: "NOT_FOUND" });
      expect(await cancelInvitation(b.slug, invitationB)).toEqual({ ok: false, error: "NOT_FOUND" });
      expect(await invitationStatus(invitationB)).toBe("pending");
    });

    it("cannot invite into, edit, delete or leave another workspace", async () => {
      signInAs(ownerA);
      expect(await inviteMember(b.slug, { email: "x@closewise.test", role: "member" })).toEqual({
        ok: false,
        error: "NOT_FOUND",
      });
      expect(await updateWorkspace(b.slug, { name: "Hacked", currency: "USD" })).toEqual({ ok: false, error: "NOT_FOUND" });
      expect(await deleteWorkspace(b.slug, { confirmName: "Beta" })).toEqual({ ok: false, error: "NOT_FOUND" });
      expect(await workspaceName(b.id)).toBe("Beta");

      signInAs(memberA);
      expect(await leaveWorkspace(b.slug)).toEqual({ ok: false, error: "NOT_FOUND" });
      expect(await memberRole(b.id, memberB.id)).toBe("member");
    });

    it("rejects every action without a session", async () => {
      signInAs(null);
      expect(await updateWorkspace(a.slug, { name: "Nope", currency: "USD" })).toEqual({ ok: false, error: "UNAUTHORIZED" });
      expect(await cancelInvitation(a.slug, invitationA)).toEqual({ ok: false, error: "UNAUTHORIZED" });
      expect(await invitationStatus(invitationA)).toBe("pending");
    });
  });
});
