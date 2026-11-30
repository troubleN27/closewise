import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { vi } from "vitest";
import { db } from "@/db";
import {
  activities,
  companies,
  contacts,
  deals,
  invitation,
  member,
  notes,
  organization,
  pipelines,
  stages,
  subscriptions,
  tasks,
  user,
} from "@/db/schema";
import { getSession } from "@/server/session";

export type TestUser = { id: string; email: string; name: string };

const createdUsers: string[] = [];
const createdOrganizations: string[] = [];

function tag() {
  return randomUUID().slice(0, 8);
}

export async function createUser(name: string): Promise<TestUser> {
  const email = `it-${name.toLowerCase()}-${tag()}@closewise.test`;
  const [row] = await db
    .insert(user)
    .values({ name, email, emailVerified: true, locale: "en" })
    .returning({ id: user.id, email: user.email, name: user.name });
  createdUsers.push(row.id);
  return row;
}

/** A workspace with its owner, a Free subscription and a one-stage default pipeline. */
export async function createWorkspace(name: string, owner: TestUser) {
  const slug = `it-${name.toLowerCase()}-${tag()}`;
  const [org] = await db
    .insert(organization)
    .values({ name, slug, currency: "USD", createdAt: new Date() })
    .returning({ id: organization.id, name: organization.name, slug: organization.slug });
  createdOrganizations.push(org.id);

  await db.insert(subscriptions).values({ organizationId: org.id, plan: "free" });
  const ownerMember = await addMember(org.id, owner, "owner");
  const [pipeline] = await db
    .insert(pipelines)
    .values({ organizationId: org.id, name: "Sales", isDefault: true, createdBy: owner.id })
    .returning({ id: pipelines.id });
  await db
    .insert(stages)
    .values({ organizationId: org.id, pipelineId: pipeline.id, name: "New", position: 0, probability: 10, createdBy: owner.id });

  return { ...org, ownerMemberId: ownerMember.id, pipelineId: pipeline.id };
}

export async function addMember(organizationId: string, member_: TestUser, role: "owner" | "admin" | "member") {
  const [row] = await db
    .insert(member)
    .values({ organizationId, userId: member_.id, role, createdAt: new Date() })
    .returning({ id: member.id });
  return row;
}

export async function createInvitation(organizationId: string, inviter: TestUser, email: string) {
  const [row] = await db
    .insert(invitation)
    .values({
      organizationId,
      inviterId: inviter.id,
      email,
      role: "member",
      status: "pending",
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    })
    .returning({ id: invitation.id });
  return row;
}

/** Sets the stored Stripe state of a workspace (the effective plan follows SPEC §7.2). */
export async function setSubscription(
  organizationId: string,
  values: Partial<typeof subscriptions.$inferInsert> & { status: string | null },
) {
  await db
    .update(subscriptions)
    .set({ plan: values.status === "trialing" || values.status === "active" ? "pro" : "free", ...values })
    .where(eq(subscriptions.organizationId, organizationId));
}

export async function subscriptionRow(organizationId: string) {
  const [row] = await db.select().from(subscriptions).where(eq(subscriptions.organizationId, organizationId));
  return row ?? null;
}

/** Makes `getSession()` return this user (or no session for `null`). */
export function signInAs(testUser: TestUser | null) {
  const session = testUser
    ? {
        user: { ...testUser, emailVerified: true, image: null, createdAt: new Date(), updatedAt: new Date() },
        session: { id: randomUUID(), userId: testUser.id, activeOrganizationId: null },
      }
    : null;
  vi.mocked(getSession).mockResolvedValue(session as Awaited<ReturnType<typeof getSession>>);
}

export async function memberRole(organizationId: string, userId: string) {
  const [row] = await db
    .select({ role: member.role })
    .from(member)
    .where(and(eq(member.organizationId, organizationId), eq(member.userId, userId)));
  return row?.role ?? null;
}

export async function invitationStatus(invitationId: string) {
  const [row] = await db.select({ status: invitation.status }).from(invitation).where(eq(invitation.id, invitationId));
  return row?.status ?? null;
}

export async function workspaceName(organizationId: string) {
  const [row] = await db
    .select({ name: organization.name })
    .from(organization)
    .where(eq(organization.id, organizationId));
  return row?.name ?? null;
}

export async function pipelineCreator(pipelineId: string) {
  const [row] = await db
    .select({ createdBy: pipelines.createdBy })
    .from(pipelines)
    .where(eq(pipelines.id, pipelineId));
  return row?.createdBy ?? null;
}

/** Deletes everything the helpers created (CRM rows cascade from organizations). */
export async function cleanup() {
  if (createdOrganizations.length > 0) {
    await db.delete(organization).where(inArray(organization.id, createdOrganizations.splice(0)));
  }
  if (createdUsers.length > 0) {
    await db.delete(user).where(inArray(user.id, createdUsers.splice(0)));
  }
}

/** CRM fixtures written straight to the database (bypassing actions). */
export async function insertCompany(organizationId: string, owner: TestUser, name = "Acme") {
  const [row] = await db
    .insert(companies)
    .values({ organizationId, name, ownerId: owner.id, createdBy: owner.id })
    .returning({ id: companies.id });
  return row.id;
}

export async function insertContact(
  organizationId: string,
  owner: TestUser,
  values: Partial<typeof contacts.$inferInsert> = {},
) {
  const [row] = await db
    .insert(contacts)
    .values({ organizationId, firstName: "Test", ownerId: owner.id, createdBy: owner.id, ...values })
    .returning({ id: contacts.id });
  return row.id;
}

export async function insertNote(
  organizationId: string,
  author: TestUser,
  parent: { contactId?: string; companyId?: string },
  body = "Note",
) {
  const [row] = await db
    .insert(notes)
    .values({ organizationId, body, authorId: author.id, createdBy: author.id, ...parent })
    .returning({ id: notes.id });
  return row.id;
}

export async function contactRow(id: string) {
  const [row] = await db.select().from(contacts).where(eq(contacts.id, id));
  return row ?? null;
}

export async function companyRow(id: string) {
  const [row] = await db.select().from(companies).where(eq(companies.id, id));
  return row ?? null;
}

export async function noteRow(id: string) {
  const [row] = await db.select().from(notes).where(eq(notes.id, id));
  return row ?? null;
}

export async function activityActions(entityId: string) {
  const rows = await db
    .select({ action: activities.action, meta: activities.meta })
    .from(activities)
    .where(eq(activities.entityId, entityId))
    .orderBy(activities.createdAt);
  return rows;
}

export async function insertStage(organizationId: string, pipelineId: string, name: string, position: number, probability = 50) {
  const [row] = await db
    .insert(stages)
    .values({ organizationId, pipelineId, name, position, probability })
    .returning({ id: stages.id });
  return row.id;
}

export async function insertPipeline(organizationId: string, name = "Partners") {
  const [row] = await db
    .insert(pipelines)
    .values({ organizationId, name, position: 1 })
    .returning({ id: pipelines.id });
  return row.id;
}

export async function insertDeal(
  organizationId: string,
  owner: TestUser,
  values: Pick<typeof deals.$inferInsert, "pipelineId" | "stageId"> & Partial<typeof deals.$inferInsert>,
) {
  const [row] = await db
    .insert(deals)
    .values({ organizationId, title: "Deal", currency: "USD", ownerId: owner.id, createdBy: owner.id, ...values })
    .returning({ id: deals.id });
  return row.id;
}

export async function insertTask(organizationId: string, creator: TestUser, values: Partial<typeof tasks.$inferInsert> = {}) {
  const [row] = await db
    .insert(tasks)
    .values({ organizationId, title: "Task", type: "call", assigneeId: creator.id, createdBy: creator.id, ...values })
    .returning({ id: tasks.id });
  return row.id;
}

export async function dealRow(id: string) {
  const [row] = await db.select().from(deals).where(eq(deals.id, id));
  return row ?? null;
}

export async function taskRow(id: string) {
  const [row] = await db.select().from(tasks).where(eq(tasks.id, id));
  return row ?? null;
}

/** Open deal ids of a column in board order. */
export async function columnOrder(stageId: string) {
  const rows = await db
    .select({ id: deals.id })
    .from(deals)
    .where(and(eq(deals.stageId, stageId), eq(deals.status, "open")))
    .orderBy(deals.position, deals.createdAt, deals.id);
  return rows.map((row) => row.id);
}
