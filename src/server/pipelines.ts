import "server-only";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { pipelines, stages } from "@/db/schema";
import type { WorkspaceContext } from "@/lib/access";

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

export type PipelineWithStages = {
  id: string;
  name: string;
  isDefault: boolean;
  stages: { id: string; name: string; probability: number; position: number }[];
};

/** Every pipeline of the workspace with its stages, default pipeline first. */
export async function listPipelines(ctx: WorkspaceContext): Promise<PipelineWithStages[]> {
  const [pipelineRows, stageRows] = await Promise.all([
    db
      .select({ id: pipelines.id, name: pipelines.name, isDefault: pipelines.isDefault })
      .from(pipelines)
      .where(eq(pipelines.organizationId, ctx.organizationId))
      .orderBy(desc(pipelines.isDefault), asc(pipelines.position), asc(pipelines.createdAt)),
    db
      .select({
        id: stages.id,
        pipelineId: stages.pipelineId,
        name: stages.name,
        probability: stages.probability,
        position: stages.position,
      })
      .from(stages)
      .where(eq(stages.organizationId, ctx.organizationId))
      .orderBy(asc(stages.position), asc(stages.createdAt)),
  ]);
  return pipelineRows.map((pipeline) => ({
    ...pipeline,
    stages: stageRows
      .filter((stage) => stage.pipelineId === pipeline.id)
      .map((stage) => ({ id: stage.id, name: stage.name, probability: stage.probability, position: stage.position })),
  }));
}

/** The pipeline from the URL if it is the workspace's, else the default one. */
export function pickPipeline(list: PipelineWithStages[], id: string | undefined) {
  return list.find((pipeline) => pipeline.id === id) ?? list.find((pipeline) => pipeline.isDefault) ?? list[0] ?? null;
}
