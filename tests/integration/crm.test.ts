import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { requireWorkspace } from "@/lib/access";
import { listActivityFeed } from "@/server/activities";
import { assignCompanies, createCompany, deleteCompanies, updateCompany } from "@/server/company-actions";
import { listCompanies } from "@/server/companies";
import { assignContacts, createContact, deleteContacts, tagContacts, updateContact } from "@/server/contact-actions";
import { listContacts } from "@/server/contacts";
import { removeMember } from "@/server/member-actions";
import { addNote, deleteNote, updateNote } from "@/server/note-actions";
import { parseCompanyFilters, parseContactFilters } from "@/lib/crm-filters";
import {
  activityActions,
  addMember,
  cleanup,
  companyRow,
  contactRow,
  createUser,
  createWorkspace,
  insertCompany,
  insertContact,
  insertNote,
  noteRow,
  signInAs,
  type TestUser,
  setSubscription,
} from "./helpers";

function data<T>(result: { ok: true; data: T } | { ok: false; error: string }): T {
  if (!result.ok) throw new Error(`Action failed: ${result.error}`);
  return result.data;
}

describe("contacts, companies, notes and activity", () => {
  let owner: TestUser;
  let admin: TestUser;
  let member: TestUser;
  let ws: Awaited<ReturnType<typeof createWorkspace>>;
  let memberMemberId: string;

  beforeEach(async () => {
    [owner, admin, member] = await Promise.all([createUser("Owner"), createUser("Admin"), createUser("Member")]);
    ws = await createWorkspace("Delta", owner);
    // Pro: these tests cover CRM behaviour, not plan limits (see limits.test.ts).
    await setSubscription(ws.id, { status: "active" });
    await addMember(ws.id, admin, "admin");
    memberMemberId = (await addMember(ws.id, member, "member")).id;
  });

  afterEach(cleanup);

  it("creates a contact linked to a company and records the activity", async () => {
    signInAs(member);
    const company = data(await createCompany(ws.slug, { name: "Alfa", website: "alfa.io", ownerId: member.id }));
    const saved = data(
      await createContact(ws.slug, {
        firstName: "Maria",
        email: "Maria@Alfa.io",
        companyId: company.id,
        tags: "VIP, vip, partner",
        ownerId: member.id,
      }),
    );
    expect(saved.status).toBe("saved");
    if (saved.status !== "saved") return;

    const row = await contactRow(saved.id);
    expect(row).toMatchObject({ email: "maria@alfa.io", companyId: company.id, tags: ["VIP", "partner"], createdBy: member.id });
    expect((await companyRow(company.id))?.website).toBe("https://alfa.io");
    expect((await activityActions(saved.id)).map((a) => a.action)).toEqual(["created"]);
  });

  it("warns about duplicates by email (any case) and normalized phone unless forced", async () => {
    await insertContact(ws.id, owner, { firstName: "Ivan", email: "ivan@x.io", phone: "+7 (999) 111-22-33" });
    signInAs(member);

    const byEmail = data(await createContact(ws.slug, { firstName: "I", email: "IVAN@X.IO", tags: [] }));
    expect(byEmail).toMatchObject({ status: "duplicate", duplicate: { name: "Ivan", matchedBy: "email" } });

    const byPhone = data(await createContact(ws.slug, { firstName: "I", phone: "+7 999 1112233", tags: [] }));
    expect(byPhone).toMatchObject({ status: "duplicate", duplicate: { matchedBy: "phone" } });

    const forced = data(await createContact(ws.slug, { firstName: "I", email: "ivan@x.io", tags: [] }, { force: true }));
    expect(forced.status).toBe("saved");

    // Editing a contact without touching email/phone does not trigger the warning.
    if (forced.status !== "saved") return;
    const updated = data(await updateContact(ws.slug, forced.id, { firstName: "Ivan 2", email: "ivan@x.io", tags: [] }));
    expect(updated.status).toBe("saved");
  });

  it("records field changes with readable owner names", async () => {
    const id = await insertContact(ws.id, owner, { firstName: "Olga", position: "CEO" });
    signInAs(admin);
    data(await updateContact(ws.slug, id, { firstName: "Olga", position: "CTO", ownerId: member.id, tags: [] }));
    const entries = await activityActions(id);
    expect(entries).toHaveLength(1);
    expect(entries[0].action).toBe("updated");
    expect(entries[0].meta).toEqual({
      changes: [
        { field: "position", from: "CEO", to: "CTO" },
        { field: "owner", from: "Owner", to: "Member" },
      ],
    });
  });

  it("deleting a company keeps its contacts (link cleared) and removes its notes", async () => {
    const companyId = await insertCompany(ws.id, owner);
    const contactId = await insertContact(ws.id, owner, { companyId });
    const noteId = await insertNote(ws.id, owner, { companyId });

    signInAs(member);
    expect(await deleteCompanies(ws.slug, [companyId])).toEqual({ ok: false, error: "FORBIDDEN" });

    signInAs(admin);
    expect(data(await deleteCompanies(ws.slug, [companyId]))).toEqual({ count: 1 });
    expect(await companyRow(companyId)).toBeNull();
    expect((await contactRow(contactId))?.companyId).toBeNull();
    expect(await noteRow(noteId)).toBeNull();
  });

  it("deleting a contact removes its notes and activity; members may not delete", async () => {
    signInAs(member);
    const saved = data(await createContact(ws.slug, { firstName: "Gone", tags: [] }));
    if (saved.status !== "saved") throw new Error("not saved");
    data(await addNote(ws.slug, { entityType: "contact", entityId: saved.id, body: "Hello" }));
    expect(await deleteContacts(ws.slug, [saved.id])).toEqual({ ok: false, error: "FORBIDDEN" });

    signInAs(owner);
    expect(data(await deleteContacts(ws.slug, [saved.id]))).toEqual({ count: 1 });
    expect(await contactRow(saved.id)).toBeNull();
    expect(await activityActions(saved.id)).toEqual([]);
  });

  it("notes: authors manage their own, admins manage anyone's", async () => {
    const contactId = await insertContact(ws.id, owner);
    signInAs(owner);
    const { id: noteId } = data(await addNote(ws.slug, { entityType: "contact", entityId: contactId, body: "Owner's note" }));
    expect((await activityActions(contactId)).map((a) => a.action)).toContain("note_added");

    signInAs(member);
    expect(await updateNote(ws.slug, { id: noteId, body: "Edited" })).toEqual({ ok: false, error: "FORBIDDEN" });
    expect(await deleteNote(ws.slug, noteId)).toEqual({ ok: false, error: "FORBIDDEN" });
    const own = data(await addNote(ws.slug, { entityType: "contact", entityId: contactId, body: "Mine" }));
    expect((await updateNote(ws.slug, { id: own.id, body: "Mine, edited" })).ok).toBe(true);
    expect((await noteRow(own.id))?.body).toBe("Mine, edited");

    signInAs(admin);
    expect((await updateNote(ws.slug, { id: noteId, body: "Fixed by admin" })).ok).toBe(true);
    expect((await deleteNote(ws.slug, own.id)).ok).toBe(true);
    expect(await noteRow(own.id)).toBeNull();
  });

  it("bulk actions change owner and add tags with activity", async () => {
    const first = await insertContact(ws.id, owner, { tags: ["vip"] });
    const second = await insertContact(ws.id, owner);
    signInAs(member);

    expect(data(await assignContacts(ws.slug, { ids: [first, second], ownerId: member.id }))).toEqual({ count: 2 });
    expect((await contactRow(first))?.ownerId).toBe(member.id);
    expect(data(await tagContacts(ws.slug, { ids: [first, second], tag: "VIP" }))).toEqual({ count: 1 });
    expect((await contactRow(first))?.tags).toEqual(["vip"]);
    expect((await contactRow(second))?.tags).toEqual(["VIP"]);

    const companyId = await insertCompany(ws.id, owner);
    expect(data(await assignCompanies(ws.slug, { ids: [companyId], ownerId: admin.id }))).toEqual({ count: 1 });
    expect((await companyRow(companyId))?.ownerId).toBe(admin.id);
  });

  it("filters, searches and sorts lists", async () => {
    const companyId = await insertCompany(ws.id, owner, "Zeta");
    await insertContact(ws.id, owner, { firstName: "Anna", source: "ads", tags: ["vip"], companyId });
    await insertContact(ws.id, member, { firstName: "Boris", email: "boris@b.io", source: "cold" });
    await insertContact(ws.id, owner, { firstName: "100%_match" });
    signInAs(owner);
    const ctx = await requireWorkspace(ws.slug);

    const names = async (params: Record<string, string>) =>
      (await listContacts(ctx, parseContactFilters(params))).rows.map((row) => row.firstName);

    expect(await names({ sort: "name", dir: "asc" })).toEqual(["100%_match", "Anna", "Boris"]);
    expect(await names({ tag: "vip" })).toEqual(["Anna"]);
    expect(await names({ source: "cold" })).toEqual(["Boris"]);
    expect(await names({ company: companyId })).toEqual(["Anna"]);
    expect(await names({ owner: member.id })).toEqual(["Boris"]);
    expect(await names({ q: "B.IO" })).toEqual(["Boris"]);
    // LIKE wildcards in the search are literal.
    expect(await names({ q: "%_" })).toEqual(["100%_match"]);

    const companies = await listCompanies(ctx, parseCompanyFilters({}));
    expect(companies.rows.map((row) => [row.name, row.contactCount])).toEqual([["Zeta", 1]]);
  });

  it("the company feed includes its contacts' activity", async () => {
    signInAs(owner);
    const company = data(await createCompany(ws.slug, { name: "Feed Co" }));
    const saved = data(await createContact(ws.slug, { firstName: "Lena", companyId: company.id, tags: [] }));
    if (saved.status !== "saved") throw new Error("not saved");
    data(await updateCompany(ws.slug, company.id, { name: "Feed Company" }));

    const feed = await listActivityFeed(await requireWorkspace(ws.slug), "company", company.id);
    expect(feed.map((item) => [item.entityType, item.action, item.contactName])).toEqual([
      ["company", "updated", null],
      ["contact", "created", "Lena"],
      ["company", "created", null],
    ]);
  });

  it("removing a member reassigns their contacts and companies", async () => {
    const contactId = await insertContact(ws.id, member);
    const companyId = await insertCompany(ws.id, member);
    signInAs(owner);
    data(await removeMember(ws.slug, { memberId: memberMemberId, reassignToUserId: admin.id }));
    expect((await contactRow(contactId))?.ownerId).toBe(admin.id);
    expect((await companyRow(companyId))?.ownerId).toBe(admin.id);
  });
});
