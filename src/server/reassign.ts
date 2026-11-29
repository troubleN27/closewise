import "server-only";
import { and, eq } from "drizzle-orm";
import type { db } from "@/db";
import { pipelines, stages } from "@/db/schema";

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
}
