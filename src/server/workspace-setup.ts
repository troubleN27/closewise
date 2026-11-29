import "server-only";
import { db } from "@/db";
import { pipelines, stages, subscriptions } from "@/db/schema";
import type { Locale } from "@/i18n/routing";
import { buildDefaultPipeline } from "@/lib/default-pipeline";

/** Free subscription and the default pipeline for a freshly created workspace. */
export async function setupWorkspaceDefaults(params: { organizationId: string; userId: string; locale: Locale }) {
  const template = buildDefaultPipeline(params.locale);

  await db.transaction(async (tx) => {
    await tx
      .insert(subscriptions)
      .values({ organizationId: params.organizationId, plan: "free" })
      .onConflictDoNothing();

    const [pipeline] = await tx
      .insert(pipelines)
      .values({
        organizationId: params.organizationId,
        name: template.name,
        position: 0,
        isDefault: true,
        createdBy: params.userId,
      })
      .returning({ id: pipelines.id });

    await tx.insert(stages).values(
      template.stages.map((stage) => ({
        ...stage,
        organizationId: params.organizationId,
        pipelineId: pipeline.id,
        createdBy: params.userId,
      })),
    );
  });
}
