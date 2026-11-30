import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AccessError, requireWorkspace, requireWorkspacePage } from "@/lib/access";
import { cancelInvitation, inviteMember, leaveWorkspace, removeMember, updateMemberRole } from "@/server/member-actions";
import { listMembers, listPendingInvitations } from "@/server/members";
import { deleteWorkspace, updateWorkspace } from "@/server/settings-actions";
import { listActivityFeed } from "@/server/activities";
import { assignCompanies, createCompany, deleteCompanies, updateCompany } from "@/server/company-actions";
import { getCompany, listCompanies } from "@/server/companies";
import {
  assignContacts,
  createContact,
  deleteContacts,
  findCompanyOptions,
  tagContacts,
  updateContact,
} from "@/server/contact-actions";
import { getContact, listContacts } from "@/server/contacts";
import { contactsCsv } from "@/server/exports";
import { addNote, deleteNote, updateNote } from "@/server/note-actions";
import { listNotes } from "@/server/notes";
import { parseCompanyFilters, parseContactFilters } from "@/lib/crm-filters";
import {
  addMember,
  cleanup,
  companyRow,
  contactRow,
  createInvitation,
  createUser,
  createWorkspace,
  insertCompany,
  insertContact,
  insertNote,
  invitationStatus,
  memberRole,
  noteRow,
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
  let contactA: string;
  let contactB: string;
  let companyA: string;
  let companyB: string;
  let noteB: string;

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
    [companyA, companyB] = await Promise.all([
      insertCompany(a.id, ownerA, "Alpha Co"),
      insertCompany(b.id, ownerB, "Beta Co"),
    ]);
    [contactA, contactB] = await Promise.all([
      insertContact(a.id, ownerA, { firstName: "Alice", email: "same@closewise.test", tags: ["a"] }),
      insertContact(b.id, ownerB, { firstName: "Bob", email: "same@closewise.test", companyId: companyB, tags: ["b"] }),
    ]);
    noteB = await insertNote(b.id, ownerB, { contactId: contactB }, "Secret");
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

  describe("CRM records (contacts, companies, notes, activity)", () => {
    it("server loads never return another workspace's records", async () => {
      signInAs(ownerA);
      const ctx = await requireWorkspace(a.slug);
      expect(await getContact(ctx, contactB)).toBeNull();
      expect(await getCompany(ctx, companyB)).toBeNull();
      expect(await listNotes(ctx, "contact", contactB)).toEqual([]);
      expect(await listActivityFeed(ctx, "contact", contactB)).toEqual([]);
      expect((await listContacts(ctx, parseContactFilters({}))).rows.map((row) => row.id)).toEqual([contactA]);
      expect((await listContacts(ctx, parseContactFilters({ company: companyB }))).rows).toEqual([]);
      expect((await listCompanies(ctx, parseCompanyFilters({}))).rows.map((row) => row.id)).toEqual([companyA]);
      const options = await findCompanyOptions(a.slug, "");
      expect(options.ok && options.data.map((option) => option.id)).toEqual([companyA]);
      expect(await findCompanyOptions(b.slug, "")).toEqual({ ok: false, error: "NOT_FOUND" });
    });

    it("duplicate checks look only inside the workspace", async () => {
      signInAs(ownerA);
      const result = await createContact(a.slug, { firstName: "Al", email: "SAME@closewise.test", tags: [] });
      expect(result.ok && result.data.status === "duplicate" && result.data.duplicate.id).toBe(contactA);
    });

    it("cannot change, tag, reassign or delete another workspace's contacts and companies", async () => {
      signInAs(ownerA);
      const input = { firstName: "Hacked", tags: [] };
      const notFound = { ok: false, error: "NOT_FOUND" };
      expect(await updateContact(a.slug, contactB, input)).toEqual(notFound);
      expect(await updateContact(b.slug, contactB, input)).toEqual(notFound);
      expect(await updateCompany(a.slug, companyB, { name: "Hacked" })).toEqual(notFound);
      expect(await deleteContacts(a.slug, [contactB])).toEqual(notFound);
      expect(await deleteCompanies(a.slug, [companyB])).toEqual(notFound);
      expect(await deleteContacts(b.slug, [contactB])).toEqual(notFound);
      expect(await assignContacts(a.slug, { ids: [contactB], ownerId: ownerA.id })).toEqual(notFound);
      expect(await assignCompanies(a.slug, { ids: [companyB], ownerId: ownerA.id })).toEqual(notFound);
      expect(await tagContacts(a.slug, { ids: [contactB], tag: "pwned" })).toEqual({ ok: true, data: { count: 0 } });

      expect(await contactRow(contactB)).toMatchObject({ firstName: "Bob", ownerId: ownerB.id, tags: ["b"] });
      expect((await companyRow(companyB))?.name).toBe("Beta Co");
    });

    it("rejects related IDs (company, owner) from another workspace", async () => {
      signInAs(ownerA);
      const invalidCompany = { ok: false, error: "INVALID_COMPANY" };
      const invalidOwner = { ok: false, error: "INVALID_OWNER" };
      expect(await createContact(a.slug, { firstName: "X", companyId: companyB, tags: [] })).toEqual(invalidCompany);
      expect(await createContact(a.slug, { firstName: "X", ownerId: ownerB.id, tags: [] })).toEqual(invalidOwner);
      expect(await updateContact(a.slug, contactA, { firstName: "Alice", companyId: companyB, tags: [] })).toEqual(
        invalidCompany,
      );
      expect(await createCompany(a.slug, { name: "X", ownerId: ownerB.id })).toEqual(invalidOwner);
      expect(await assignContacts(a.slug, { ids: [contactA], ownerId: ownerB.id })).toEqual(invalidOwner);
      expect((await contactRow(contactA))?.companyId).toBeNull();
    });

    it("cannot add, edit or delete notes of another workspace", async () => {
      signInAs(ownerA);
      const notFound = { ok: false, error: "NOT_FOUND" };
      expect(await addNote(a.slug, { entityType: "contact", entityId: contactB, body: "x" })).toEqual(notFound);
      expect(await addNote(a.slug, { entityType: "company", entityId: companyB, body: "x" })).toEqual(notFound);
      expect(await updateNote(a.slug, { id: noteB, body: "Hacked" })).toEqual(notFound);
      expect(await deleteNote(a.slug, noteB)).toEqual(notFound);
      expect(await deleteNote(b.slug, noteB)).toEqual(notFound);
      expect((await noteRow(noteB))?.body).toBe("Secret");
    });

    it("CSV export: another workspace is a 404, no session is a 401", async () => {
      const request = () => new Request("http://localhost/en/app/x/contacts/export");
      signInAs(ownerA);
      expect((await contactsCsv(request(), { locale: "en", workspace: b.slug })).status).toBe(404);
      signInAs(null);
      expect((await contactsCsv(request(), { locale: "en", workspace: a.slug })).status).toBe(401);
    });

    it("rejects CRM actions without a session", async () => {
      signInAs(null);
      expect(await createContact(a.slug, { firstName: "X", tags: [] })).toEqual({ ok: false, error: "UNAUTHORIZED" });
      expect(await deleteContacts(a.slug, [contactA])).toEqual({ ok: false, error: "UNAUTHORIZED" });
      expect(await contactRow(contactA)).not.toBeNull();
    });
  });
});
