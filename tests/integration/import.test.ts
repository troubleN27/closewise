import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { companies, contacts } from "@/db/schema";
import { importBatch } from "@/server/import-actions";
import {
  addMember,
  cleanup,
  createUser,
  createWorkspace,
  insertCompany,
  insertContact,
  setSubscription,
  signInAs,
  type TestUser,
} from "./helpers";

const contactsBatch = (rows: Record<string, string>[]) => ({
  entity: "contacts" as const,
  rows: rows.map((values, index) => ({ line: index + 2, values })),
});

describe("CSV import (SPEC §6.6)", () => {
  let owner: TestUser;
  let admin: TestUser;
  let member: TestUser;
  let ws: Awaited<ReturnType<typeof createWorkspace>>;

  beforeEach(async () => {
    [owner, admin, member] = await Promise.all([createUser("Owner"), createUser("Admin"), createUser("Member")]);
    ws = await createWorkspace("Import", owner);
    await addMember(ws.id, admin, "admin");
    await addMember(ws.id, member, "member");
    // Three members exceed Free seats: Pro for most tests (read-only would hide the role checks).
    await setSubscription(ws.id, { status: "active" });
  });

  afterEach(cleanup);

  it("is Pro only and for admins and the owner", async () => {
    signInAs(member);
    expect(await importBatch(ws.slug, contactsBatch([{ firstName: "Anna" }]))).toEqual({ ok: false, error: "FORBIDDEN" });

    await setSubscription(ws.id, { status: "canceled" });
    signInAs(owner);
    expect(await importBatch(ws.slug, contactsBatch([{ firstName: "Anna" }]))).toEqual({ ok: false, error: "PRO_REQUIRED" });
  });

  it("creates contacts, links or creates companies, skips duplicates and reports errors", async () => {
    await insertContact(ws.id, owner, { firstName: "Existing", email: "taken@example.com" });
    const acme = await insertCompany(ws.id, owner, "Acme");
    signInAs(admin);

    const result = await importBatch(
      ws.slug,
      contactsBatch([
        { firstName: "Anna", email: "anna@example.com", company: "ACME", source: "Рекомендация", tags: "vip; b2b" },
        { firstName: "Boris", phone: "+7 (999) 111-22-33", company: "Nordwind" },
        { firstName: "Dup", email: "TAKEN@example.com" },
        { firstName: "Dup in file", email: "anna@example.com" },
        { firstName: "", email: "nobody@example.com" },
        { firstName: "Bad email", email: "not-an-email" },
        { firstName: "Vera", company: "nordwind" },
      ]),
    );
    expect(result).toEqual({
      ok: true,
      data: {
        created: 3,
        duplicates: 2,
        companiesCreated: 1,
        errors: [
          { line: 6, reason: "firstNameRequired" },
          { line: 7, reason: "emailInvalid" },
        ],
      },
    });

    const rows = await db
      .select({ firstName: contacts.firstName, companyId: contacts.companyId, source: contacts.source, tags: contacts.tags, ownerId: contacts.ownerId })
      .from(contacts)
      .where(eq(contacts.organizationId, ws.id));
    const anna = rows.find((row) => row.firstName === "Anna");
    expect(anna).toMatchObject({ companyId: acme, source: "referral", tags: ["vip", "b2b"], ownerId: admin.id });
    const nordwind = await db
      .select({ id: companies.id })
      .from(companies)
      .where(and(eq(companies.organizationId, ws.id), eq(companies.name, "Nordwind")));
    expect(nordwind).toHaveLength(1);
    expect(rows.find((row) => row.firstName === "Vera")?.companyId).toBe(nordwind[0].id);
    expect(rows.find((row) => row.firstName === "Boris")?.companyId).toBe(nordwind[0].id);
  });

  it("companies: the same name (any case) is a duplicate; sizes are parsed", async () => {
    await insertCompany(ws.id, owner, "Acme");
    signInAs(owner);
    const result = await importBatch(ws.slug, {
      entity: "companies",
      rows: [
        { line: 2, values: { name: "acme" } },
        { line: 3, values: { name: "Globex", website: "globex.com", size: "11–50 сотрудников" } },
        { line: 4, values: { name: "GLOBEX" } },
        { line: 5, values: { name: "Initech", website: "not a website"} },
      ],
    });
    expect(result).toEqual({
      ok: true,
      data: { created: 1, duplicates: 2, companiesCreated: 0, errors: [{ line: 5, reason: "websiteInvalid" }] },
    });
    const [globex] = await db.select().from(companies).where(and(eq(companies.organizationId, ws.id), eq(companies.name, "Globex")));
    expect(globex).toMatchObject({ website: "https://globex.com", size: "11-50" });
  });

  it("duplicates and companies are checked only inside the workspace", async () => {
    const otherOwner = await createUser("Other");
    const other = await createWorkspace("Other", otherOwner);
    await insertContact(other.id, otherOwner, { firstName: "Theirs", email: "shared@example.com" });
    const theirCompany = await insertCompany(other.id, otherOwner, "Shared Co");
    signInAs(owner);

    const result = await importBatch(ws.slug, contactsBatch([{ firstName: "Mine", email: "shared@example.com", company: "Shared Co" }]));
    expect(result).toMatchObject({ ok: true, data: { created: 1, duplicates: 0, companiesCreated: 1 } });
    const [mine] = await db.select().from(contacts).where(and(eq(contacts.organizationId, ws.id), eq(contacts.firstName, "Mine")));
    expect(mine.companyId).not.toBe(theirCompany);
    expect(await importBatch(other.slug, contactsBatch([{ firstName: "X" }]))).toEqual({ ok: false, error: "NOT_FOUND" });
  });

  it("rejects oversized batches", async () => {
    signInAs(owner);
    const rows = Array.from({ length: 251 }, () => ({ firstName: "Row" }));
    expect(await importBatch(ws.slug, contactsBatch(rows))).toEqual({ ok: false, error: "VALIDATION" });
  });
});
