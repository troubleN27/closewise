import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { db } from "@/db";
import { activities, companies, contacts, deals, notes, organization, pipelines, stages, tasks } from "@/db/schema";
import type { Locale } from "@/i18n/routing";
import type { EntityType } from "@/lib/crm-constants";
import { buildSampleData } from "@/lib/sample-data";

/**
 * Fills a fresh workspace with sample data (SPEC §5) in one transaction, on its default
 * pipeline. Everything is marked `is_sample`, so it does not count towards Free limits.
 */
export async function seedSampleData(params: { organizationId: string; userId: string; locale: Locale; now?: Date }) {
  const { organizationId } = params;
  await db.transaction(async (tx) => {
    const [workspace] = await tx
      .select({ currency: organization.currency })
      .from(organization)
      .where(eq(organization.id, organizationId));
    const [pipeline] = await tx
      .select({ id: pipelines.id })
      .from(pipelines)
      .where(and(eq(pipelines.organizationId, organizationId), eq(pipelines.isDefault, true)))
      .limit(1);
    if (!workspace || !pipeline) throw new Error("Workspace or its default pipeline not found");
    const stageRows = await tx
      .select({ id: stages.id, name: stages.name })
      .from(stages)
      .where(and(eq(stages.organizationId, organizationId), eq(stages.pipelineId, pipeline.id)))
      .orderBy(asc(stages.position), asc(stages.createdAt));

    const data = buildSampleData({
      organizationId,
      userId: params.userId,
      locale: params.locale,
      currency: workspace.currency ?? "USD",
      pipelineId: pipeline.id,
      stages: stageRows,
      now: params.now ?? new Date(),
      newId: randomUUID,
    });

    await tx.insert(companies).values(data.companies);
    await tx.insert(contacts).values(data.contacts);
    await tx.insert(deals).values(data.deals);
    await tx.insert(tasks).values(data.tasks);
    await tx.insert(notes).values(data.notes);
    await tx.insert(activities).values(data.activities);
  });
}

const SAMPLE_TABLES = [
  { entityType: "task", table: tasks },
  { entityType: "deal", table: deals },
  { entityType: "contact", table: contacts },
  { entityType: "company", table: companies },
] as const satisfies ReadonlyArray<{ entityType: EntityType; table: unknown }>;

/** Whether the workspace still has any sample records. */
export async function hasSampleData(organizationId: string): Promise<boolean> {
  const checks = await Promise.all(
    [...SAMPLE_TABLES.map(({ table }) => table), notes].map((table) =>
      db
        .select({ id: table.id })
        .from(table)
        .where(and(eq(table.organizationId, organizationId), eq(table.isSample, true)))
        .limit(1),
    ),
  );
  return checks.some((rows) => rows.length > 0);
}

/**
 * Removes every sample record and its activity feed. The user's own records stay: links to
 * removed samples are cleared by the foreign keys (notes on removed samples go with them).
 */
export async function deleteSampleData(organizationId: string) {
  return db.transaction(async (tx) => {
    let count = 0;
    count += (
      await tx
        .delete(notes)
        .where(and(eq(notes.organizationId, organizationId), eq(notes.isSample, true)))
        .returning({ id: notes.id })
    ).length;

    for (const { entityType, table } of SAMPLE_TABLES) {
      const removed = await tx
        .delete(table)
        .where(and(eq(table.organizationId, organizationId), eq(table.isSample, true)))
        .returning({ id: table.id });
      count += removed.length;
      if (removed.length > 0) {
        await tx.delete(activities).where(
          and(
            eq(activities.organizationId, organizationId),
            eq(activities.entityType, entityType),
            inArray(
              activities.entityId,
              removed.map((row) => row.id),
            ),
          ),
        );
      }
    }
    return count;
  });
}
