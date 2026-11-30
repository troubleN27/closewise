import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { activities } from "@/db/schema";
import type { WorkspaceContext } from "@/lib/access";
import type { EntityType } from "@/lib/crm-constants";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Executor = Tx | typeof db;

export type ActivityAction =
  | "created"
  | "updated"
  | "note_added"
  | "stage_changed"
  | "won"
  | "lost"
  | "reopened"
  | "task_completed"
  | "task_reopened";

export type ActivityInput = {
  entityType: EntityType;
  entityId: string;
  action: ActivityAction;
  meta?: Record<string, unknown>;
};

/** Writes entries to the activity feed (SPEC §6.1); call inside the same transaction as the change. */
export async function recordActivity(executor: Executor, ctx: WorkspaceContext, entries: ActivityInput | ActivityInput[]) {
  const list = Array.isArray(entries) ? entries : [entries];
  if (list.length === 0) return;
  await executor.insert(activities).values(
    list.map((entry) => ({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      entityType: entry.entityType,
      entityId: entry.entityId,
      action: entry.action,
      meta: entry.meta ?? null,
    })),
  );
}

/** Removes the feed of deleted records (activities have no FK to their entity). */
export async function deleteActivities(executor: Executor, ctx: WorkspaceContext, entityType: EntityType, ids: string[]) {
  if (ids.length === 0) return;
  await executor
    .delete(activities)
    .where(
      and(
        eq(activities.organizationId, ctx.organizationId),
        eq(activities.entityType, entityType),
        inArray(activities.entityId, ids),
      ),
    );
}
