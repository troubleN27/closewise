import { randomUUID } from "node:crypto";
import { createElement } from "react";
import { and, eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/db";
import { companies, contacts, deals, guestSignups, member, organization, subscriptions, user } from "@/db/schema";
import { auth } from "@/lib/auth";
import { requireWorkspace, AccessError } from "@/lib/access";
import { GUEST_EMAIL_DOMAIN } from "@/lib/auth-schema-options";
import { sendMail } from "@/lib/mail";
import { getContact } from "@/server/contacts";
import { deleteContacts, updateContact } from "@/server/contact-actions";
import { consumeGuestQuota, createGuestWorkspace } from "@/server/guest";
import { importBatch } from "@/server/import-actions";
import { cancelInvitation, inviteMember, removeMember, updateMemberRole } from "@/server/member-actions";
import { deleteWorkspace } from "@/server/settings-actions";
import { createWorkspace as createWorkspaceAction } from "@/server/workspace-actions";
import { cleanup, createUser, createWorkspace, insertContact, signInAs, type TestUser } from "./helpers";

const transportSend = vi.hoisted(() => vi.fn(async () => ({})));
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail: transportSend }) } }));

const restricted = { ok: false, error: "GUEST_RESTRICTED" };
const notFound = { ok: false, error: "NOT_FOUND" };

const guestUsers: string[] = [];
const guestOrganizations: string[] = [];

/** A guest user as the anonymous plugin creates it. */
async function createGuestUser(): Promise<TestUser> {
  const [row] = await db
    .insert(user)
    .values({ name: "Guest", email: `guest-${randomUUID()}@${GUEST_EMAIL_DOMAIN}`, emailVerified: false, isAnonymous: true })
    .returning({ id: user.id, email: user.email, name: user.name });
  guestUsers.push(row.id);
  return row;
}

async function newGuest(locale: "ru" | "en" = "en") {
  const guest = await createGuestUser();
  const workspace = await createGuestWorkspace({ userId: guest.id, locale });
  guestOrganizations.push(workspace.id);
  return { guest, workspace };
}

function signInAsGuest(guest: TestUser) {
  signInAs({ ...guest, isAnonymous: true } as TestUser);
}

/** A far-future day nobody else uses, so counters start from zero. */
function isolatedDay() {
  return new Date(Date.UTC(2200 + Math.floor(Math.random() * 700), Math.floor(Math.random() * 12), 1 + Math.floor(Math.random() * 27)));
}

afterAll(async () => {
  if (guestOrganizations.length > 0) await db.delete(organization).where(inArray(organization.id, guestOrganizations));
  if (guestUsers.length > 0) await db.delete(user).where(inArray(user.id, guestUsers));
  await cleanup();
});

describe("guest sign-in limits", () => {
  const usedDays: string[] = [];
  afterAll(async () => {
    if (usedDays.length > 0) await db.delete(guestSignups).where(inArray(guestSignups.day, usedDays));
  });

  it("allows 10 guest sign-ins per IP a day", async () => {
    const day = isolatedDay();
    usedDays.push(day.toISOString().slice(0, 10));
    const ip = `203.0.113.${Math.floor(Math.random() * 250)}`;
    for (let i = 0; i < 10; i += 1) expect(await consumeGuestQuota(ip, day)).toBe(true);
    expect(await consumeGuestQuota(ip, day)).toBe(false);
    expect(await consumeGuestQuota("198.51.100.1", day)).toBe(true);
  });

  it("stops at the site-wide daily limit without using up the IP quota", async () => {
    const day = isolatedDay();
    const dayKey = day.toISOString().slice(0, 10);
    usedDays.push(dayKey);
    vi.stubEnv("GUEST_DAILY_LIMIT", "3");
    try {
      for (const ip of ["192.0.2.1", "192.0.2.2", "192.0.2.3"]) expect(await consumeGuestQuota(ip, day)).toBe(true);
      expect(await consumeGuestQuota("192.0.2.4", day)).toBe(false);
      const rows = await db.select().from(guestSignups).where(eq(guestSignups.day, dayKey));
      expect(rows.find((row) => row.key === "all")?.count).toBe(3);
      // The rejected visitor's IP counter is rolled back; IPs are stored hashed.
      expect(rows.filter((row) => row.key.startsWith("ip:")).map((row) => row.count).sort()).toEqual([0, 1, 1, 1]);
      expect(rows.some((row) => row.key.includes("192.0.2"))).toBe(false);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe("guest workspace", () => {
  it("is a filled USD workspace owned by the guest, marked for removal in 24 h", async () => {
    const before = Date.now();
    const { guest, workspace } = await newGuest("ru");

    const [org] = await db.select().from(organization).where(eq(organization.id, workspace.id));
    expect(org.name).toBe("Brightline Studio");
    expect(org.slug).toMatch(/^guest-[a-z0-9]{4,8}$/);
    expect(org.currency).toBe("USD");
    expect(org.isGuest).toBe(true);
    const expiresIn = org.guestExpiresAt!.getTime() - before;
    expect(expiresIn).toBeGreaterThan(24 * 3600_000 - 60_000);
    expect(expiresIn).toBeLessThan(24 * 3600_000 + 60_000);

    const [owner] = await db.select().from(member).where(eq(member.organizationId, workspace.id));
    expect(owner).toMatchObject({ userId: guest.id, role: "owner" });
    const [subscription] = await db.select().from(subscriptions).where(eq(subscriptions.organizationId, workspace.id));
    expect(subscription.plan).toBe("free");

    const count = async (table: typeof contacts | typeof companies | typeof deals) =>
      (await db.select({ id: table.id }).from(table).where(eq(table.organizationId, workspace.id))).length;
    expect(await count(contacts)).toBe(25);
    expect(await count(companies)).toBe(8);
    expect(await count(deals)).toBe(18);

    // The guest's language is the language of the page the button was pressed on.
    const [row] = await db.select({ locale: user.locale, name: user.name }).from(user).where(eq(user.id, guest.id));
    expect(row).toEqual({ locale: "ru", name: "Гость" });

    signInAsGuest(guest);
    const ctx = await requireWorkspace(workspace.slug);
    expect(ctx.isGuest).toBe(true);
  });

  it("is not a guest workspace for regular users", async () => {
    const owner = await createUser("Regular");
    const ws = await createWorkspace("Regular", owner);
    signInAs(owner);
    expect((await requireWorkspace(ws.slug)).isGuest).toBe(false);
  });
});

describe("restricted actions in guest access", () => {
  let guest: TestUser;
  let slug: string;
  let organizationId: string;

  beforeAll(async () => {
    const created = await newGuest();
    guest = created.guest;
    slug = created.workspace.slug;
    organizationId = created.workspace.id;
  });

  it("rejects CSV import", async () => {
    signInAsGuest(guest);
    const batch = { entity: "contacts", rows: [{ line: 2, values: { firstName: "Anna" } }] };
    expect(await importBatch(slug, batch)).toEqual(restricted);
  });

  it("rejects invitations and member changes", async () => {
    signInAsGuest(guest);
    expect(await inviteMember(slug, { email: "friend@closewise.test", role: "member" })).toEqual(restricted);
    expect(await cancelInvitation(slug, randomUUID())).toEqual(restricted);
    expect(await updateMemberRole(slug, { memberId: randomUUID(), role: "admin" })).toEqual(restricted);
    expect(await removeMember(slug, { memberId: randomUUID(), reassignToUserId: guest.id })).toEqual(restricted);
  });

  it("rejects deleting the workspace", async () => {
    signInAsGuest(guest);
    expect(await deleteWorkspace(slug, { confirmName: "Brightline Studio" })).toEqual(restricted);
    expect(await db.select({ id: organization.id }).from(organization).where(eq(organization.id, organizationId))).toHaveLength(1);
  });

  it("rejects creating another workspace", async () => {
    signInAsGuest(guest);
    expect(await createWorkspaceAction({ name: "Second", currency: "USD", withSamples: false })).toEqual({
      ok: false,
      error: "GUEST_RESTRICTED",
    });
  });

  it("keeps CRM work open", async () => {
    signInAsGuest(guest);
    const [contact] = await db
      .select({ id: contacts.id })
      .from(contacts)
      .where(eq(contacts.organizationId, organizationId))
      .limit(1);
    const result = await updateContact(slug, contact.id, { firstName: "Renamed", tags: [] });
    expect(result.ok).toBe(true);
  });
});

describe("Better Auth endpoints in guest access", () => {
  it("blocks account changes for a guest session", async () => {
    const signedIn = await auth.api.signInAnonymous({ headers: new Headers(), returnHeaders: true });
    guestUsers.push(signedIn.response.user.id);
    const cookie = signedIn.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; ");
    const headers = new Headers({ cookie });

    for (const call of [
      () => auth.api.deleteUser({ headers, body: {} }),
      () => auth.api.changePassword({ headers, body: { currentPassword: "x".repeat(8), newPassword: "y".repeat(8) } }),
    ]) {
      await expect(call()).rejects.toMatchObject({ body: { code: "GUEST_RESTRICTED" } });
    }
    const [row] = await db.select({ id: user.id }).from(user).where(eq(user.id, signedIn.response.user.id));
    expect(row).toBeDefined();
  });

  it("closes the public anonymous sign-in endpoint", async () => {
    const baseUrl = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
    const response = await auth.handler(
      new Request(`${baseUrl}/api/auth/sign-in/anonymous`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: baseUrl },
        body: "{}",
      }),
    );
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: "GUEST_RESTRICTED" });
  });
});

describe("emails in guest access", () => {
  it("never sends mail to a guest address", async () => {
    vi.stubEnv("MAIL_CAPTURE_DIR", "");
    vi.stubEnv("SMTP_HOST", "smtp.closewise.test");
    vi.stubEnv("SMTP_USER", "mailer@closewise.test");
    vi.stubEnv("SMTP_PASSWORD", "not-a-real-password");
    try {
      transportSend.mockClear();
      await sendMail({ to: `guest-${randomUUID()}@${GUEST_EMAIL_DOMAIN}`, subject: "Trial", template: createElement("p", null, "Hi") });
      expect(transportSend).not.toHaveBeenCalled();
      // The same call to a real address does reach the transport (the mock is wired).
      await sendMail({ to: "anna@closewise.test", subject: "Trial", template: createElement("p", null, "Hi") });
      expect(transportSend).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe("guest isolation", () => {
  it("guest A sees and changes nothing of guest B or a regular workspace", async () => {
    const a = await newGuest();
    const b = await newGuest();
    const owner = await createUser("Isolated");
    const regular = await createWorkspace("Isolated", owner);
    const regularContact = await insertContact(regular.id, owner);
    const [guestBContact] = await db
      .select({ id: contacts.id })
      .from(contacts)
      .where(eq(contacts.organizationId, b.workspace.id))
      .limit(1);

    signInAsGuest(a.guest);
    for (const slug of [b.workspace.slug, regular.slug]) {
      await expect(requireWorkspace(slug)).rejects.toEqual(new AccessError("NOT_FOUND"));
    }
    const ctxA = await requireWorkspace(a.workspace.slug);
    expect(await getContact(ctxA, guestBContact.id)).toBeNull();
    expect(await getContact(ctxA, regularContact)).toBeNull();
    expect(await updateContact(b.workspace.slug, guestBContact.id, { firstName: "X", tags: [] })).toEqual(notFound);
    expect(await updateContact(a.workspace.slug, guestBContact.id, { firstName: "X", tags: [] })).toEqual(notFound);
    expect(await deleteContacts(regular.slug, [regularContact])).toEqual(notFound);

    const stillThere = await db
      .select({ id: contacts.id })
      .from(contacts)
      .where(and(inArray(contacts.id, [guestBContact.id, regularContact])));
    expect(stillThere).toHaveLength(2);
  });
});
