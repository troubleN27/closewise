import "server-only";
import { and, eq } from "drizzle-orm";
import type { db } from "@/db";
import { companies, contacts, deals, pipelines, stages, tasks } from "@/db/schema";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Moves everything a member is responsible for in one workspace to another member (PRD §7).
 * The single place to extend when new tables get owner/assignee columns.
 */
export async function reassignMemberRecords(
  tx: Tx,
  params: { organizationId: string; fromUserId: string; toUserId: string },
) {
  const { organizationId, fromUserId, toUserId } = params;
  await tx
    .update(pipelines)
    .set({ createdBy: toUserId })
    .where(and(eq(pipelines.organizationId, organizationId), eq(pipelines.createdBy, fromUserId)));
  await tx
    .update(stages)
    .set({ createdBy: toUserId })
    .where(and(eq(stages.organizationId, organizationId), eq(stages.createdBy, fromUserId)));
  await tx
    .update(companies)
    .set({ ownerId: toUserId })
    .where(and(eq(companies.organizationId, organizationId), eq(companies.ownerId, fromUserId)));
  await tx
    .update(contacts)
    .set({ ownerId: toUserId })
    .where(and(eq(contacts.organizationId, organizationId), eq(contacts.ownerId, fromUserId)));
  await tx
    .update(deals)
    .set({ ownerId: toUserId })
    .where(and(eq(deals.organizationId, organizationId), eq(deals.ownerId, fromUserId)));
  await tx
    .update(tasks)
    .set({ assigneeId: toUserId })
    .where(and(eq(tasks.organizationId, organizationId), eq(tasks.assigneeId, fromUserId)));
}
