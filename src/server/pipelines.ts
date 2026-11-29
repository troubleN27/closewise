import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { pipelines, stages } from "@/db/schema";

/** Default pipeline of the workspace with its stages in board order. */
export async function getDefaultPipeline(organizationId: string) {
  const [pipeline] = await db
    .select({ id: pipelines.id, name: pipelines.name })
    .from(pipelines)
    .where(and(eq(pipelines.organizationId, organizationId), eq(pipelines.isDefault, true)))
    .limit(1);
  if (!pipeline) return null;

  const pipelineStages = await db
    .select({ id: stages.id, name: stages.name, probability: stages.probability })
    .from(stages)
    .where(and(eq(stages.organizationId, organizationId), eq(stages.pipelineId, pipeline.id)))
    .orderBy(asc(stages.position));

  return { ...pipeline, stages: pipelineStages };
}
