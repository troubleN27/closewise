import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { vi } from "vitest";
import { db } from "@/db";
import { invitation, member, organization, pipelines, stages, subscriptions, user } from "@/db/schema";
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
