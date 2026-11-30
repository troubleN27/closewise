"use server";

import { and, asc, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { pipelines, stages } from "@/db/schema";
import { locales } from "@/i18n/routing";
import { ActionError, workspaceAction, type WorkspaceContext } from "@/lib/access";
import { recordActivity } from "@/lib/activity";
import { buildDefaultPipeline } from "@/lib/default-pipeline";
import { assertLimit } from "@/lib/limits";
import { isPipelineLocked } from "@/lib/plans";
import { pipelineNameSchema, reorderSchema, stageSchema } from "@/lib/validations/deals";
import { findStage, parseInput } from "@/server/crm-refs";
import { moveDealsToStage } from "@/server/deal-positions";

/** Pipeline and stage settings (SPEC §6.3), admins and the owner only. */

function revalidateCrm() {
  revalidatePath("/[locale]/app/[workspace]", "layout");
}

async function findPipeline(ctx: WorkspaceContext, id: string) {
  const [row] = await db
    .select({ id: pipelines.id, name: pipelines.name, isDefault: pipelines.isDefault })
    .from(pipelines)
    .where(and(eq(pipelines.organizationId, ctx.organizationId), eq(pipelines.id, id)))
    .limit(1);
  if (!row) throw new ActionError("NOT_FOUND");
  return row;
}

/** A pipeline that can be changed on the current plan (on Free only the default one, SPEC §7.3). */
async function findWritablePipeline(ctx: WorkspaceContext, id: string) {
  const row = await findPipeline(ctx, id);
  if (isPipelineLocked(ctx.plan, row)) throw new ActionError("PIPELINE_LOCKED");
  return row;
}

const createPipelineSchema =pipelineNameSchema.extend({ locale: z.enum(locales) });

/** New pipeline with the standard stages in the user's language. */
export async function createPipeline(slug: string, input: unknown) {
  return workspaceAction(slug, { action: "pipelines.manage" }, async (ctx) => {
    const data = parseInput(createPipelineSchema, input);
    const template = buildDefaultPipeline(data.locale);
    await assertLimit(ctx, "pipelines");
    const id = await db.transaction(async (tx) => {
      const [{ max }] = await tx
        .select({ max: sql<number | null>`max(${pipelines.position})` })
        .from(pipelines)
        .where(eq(pipelines.organizationId, ctx.organizationId));
      const [row] = await tx
        .insert(pipelines)
        .values({
          organizationId: ctx.organizationId,
          name: data.name,
          position: (max ?? 0) + 1,
          createdBy: ctx.userId,
        })
        .returning({ id: pipelines.id });
      await tx.insert(stages).values(
        template.stages.map((stage) => ({
          ...stage,
          organizationId: ctx.organizationId,
          pipelineId: row.id,
          createdBy: ctx.userId,
        })),
      );
      return row.id;
    });
    revalidateCrm();
    return { id };
  });
}

export async function renamePipeline(slug: string, id: unknown, input: unknown) {
  return workspaceAction(slug, { action: "pipelines.manage" }, async (ctx) => {
    const pipelineId = parseInput(z.uuid(), id);
    const data = parseInput(pipelineNameSchema, input);
    await findWritablePipeline(ctx, pipelineId);
    await db
      .update(pipelines)
      .set({ name: data.name })
      .where(and(eq(pipelines.organizationId, ctx.organizationId), eq(pipelines.id, pipelineId)));
    revalidateCrm();
    return { id: pipelineId };
  });
}

/** Deletes a pipeline; its deals move to a stage of another pipeline. The default pipeline stays. */
export async function deletePipeline(slug: string, id: unknown, targetStageId: unknown) {
  return workspaceAction(slug, { action: "pipelines.manage" }, async (ctx) => {
    const pipelineId = parseInput(z.uuid(), id);
    const pipeline = await findPipeline(ctx, pipelineId);
    if (pipeline.isDefault) throw new ActionError("DEFAULT_PIPELINE");
    const target = await findStage(ctx, parseInput(z.uuid(), targetStageId));
    if (target.pipelineId === pipelineId) throw new ActionError("INVALID_STAGE");
    // Deleting a view-only pipeline is allowed (it frees the limit); its deals may only go to an editable one.
    await findWritablePipeline(ctx, target.pipelineId);

    await db.transaction(async (tx) => {
      const own = await tx
        .select({ id: stages.id, name: stages.name })
        .from(stages)
        .where(and(eq(stages.organizationId, ctx.organizationId), eq(stages.pipelineId, pipelineId)));
      const moved = await moveDealsToStage(tx, ctx, { fromStageIds: own.map((s) => s.id), toStage: target });
      const stageName = new Map(own.map((s) => [s.id, s.name]));
      await recordActivity(
        tx,
        ctx,
        moved.map((deal) => ({
          entityType: "deal" as const,
          entityId: deal.id,
          action: "stage_changed" as const,
          meta: {
            title: deal.title,
            fromStageId: deal.stageId,
            fromStage: stageName.get(deal.stageId) ?? null,
            toStageId: target.id,
            toStage: target.name,
          },
        })),
      );
      await tx.delete(pipelines).where(and(eq(pipelines.organizationId, ctx.organizationId), eq(pipelines.id, pipelineId)));
    });
    revalidateCrm();
    return { id: pipelineId };
  });
}

export async function createStage(slug: string, pipelineId: unknown, input: unknown) {
  return workspaceAction(slug, { action: "pipelines.manage" }, async (ctx) => {
    const id = parseInput(z.uuid(), pipelineId);
    const data = parseInput(stageSchema, input);
    await findWritablePipeline(ctx, id);
    const stageId = await db.transaction(async (tx) => {
      const [{ count }] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(stages)
        .where(and(eq(stages.organizationId, ctx.organizationId), eq(stages.pipelineId, id)));
      if (count >= 50) throw new ActionError("TOO_MANY_STAGES");
      const [{ max }] = await tx
        .select({ max: sql<number | null>`max(${stages.position})` })
        .from(stages)
        .where(and(eq(stages.organizationId, ctx.organizationId), eq(stages.pipelineId, id)));
      const [row] = await tx
        .insert(stages)
        .values({
          organizationId: ctx.organizationId,
          pipelineId: id,
          name: data.name,
          probability: data.probability,
          position: (max ?? -1) + 1,
          createdBy: ctx.userId,
        })
        .returning({ id: stages.id });
      return row.id;
    });
    revalidateCrm();
    return { id: stageId };
  });
}

export async function updateStage(slug: string, id: unknown, input: unknown) {
  return workspaceAction(slug, { action: "pipelines.manage" }, async (ctx) => {
    const stageId = parseInput(z.uuid(), id);
    const data = parseInput(stageSchema, input);
    const stage = await findStage(ctx, stageId);
    await findWritablePipeline(ctx, stage.pipelineId);
    await db
      .update(stages)
      .set({ name: data.name, probability: data.probability })
      .where(and(eq(stages.organizationId, ctx.organizationId), eq(stages.id, stageId)));
    revalidateCrm();
    return { id: stageId };
  });
}

/** New stage order of a pipeline; `ids` must be exactly its stages. */
export async function reorderStages(slug: string, input: unknown) {
  return workspaceAction(slug, { action: "pipelines.manage" }, async (ctx) => {
    const data = parseInput(reorderSchema, input);
    await findWritablePipeline(ctx, data.pipelineId);
    await db.transaction(async (tx) => {
      const current = await tx
        .select({ id: stages.id })
        .from(stages)
        .where(and(eq(stages.organizationId, ctx.organizationId), eq(stages.pipelineId, data.pipelineId)));
      const ids = new Set(current.map((row) => row.id));
      if (ids.size !== data.ids.length || new Set(data.ids).size !== data.ids.length || data.ids.some((id) => !ids.has(id))) {
        throw new ActionError("VALIDATION");
      }
      for (const [position, id] of data.ids.entries()) {
        await tx
          .update(stages)
          .set({ position })
          .where(and(eq(stages.organizationId, ctx.organizationId), eq(stages.id, id)));
      }
    });
    revalidateCrm();
    return { count: data.ids.length };
  });
}

/** Deletes a stage after moving its deals to another stage of the same pipeline. */
export async function deleteStage(slug: string, id: unknown, targetStageId: unknown) {
  return workspaceAction(slug, { action: "pipelines.manage" }, async (ctx) => {
    const stageId = parseInput(z.uuid(), id);
    const stage = await findStage(ctx, stageId);
    await findWritablePipeline(ctx, stage.pipelineId);
    const target = await findStage(ctx, parseInput(z.uuid(), targetStageId), stage.pipelineId);
    if (target.id === stage.id) throw new ActionError("INVALID_STAGE");

    await db.transaction(async (tx) => {
      const moved = await moveDealsToStage(tx, ctx, { fromStageIds: [stage.id], toStage: target });
      await recordActivity(
        tx,
        ctx,
        moved.map((deal) => ({
          entityType: "deal" as const,
          entityId: deal.id,
          action: "stage_changed" as const,
          meta: { title: deal.title, fromStageId: stage.id, fromStage: stage.name, toStageId: target.id, toStage: target.name },
        })),
      );
      await tx.delete(stages).where(and(eq(stages.organizationId, ctx.organizationId), eq(stages.id, stage.id)));
      // Keep positions dense: 0, 1, 2…
      const rest = await tx
        .select({ id: stages.id })
        .from(stages)
        .where(and(eq(stages.organizationId, ctx.organizationId), eq(stages.pipelineId, stage.pipelineId)))
        .orderBy(asc(stages.position), asc(stages.createdAt));
      for (const [position, row] of rest.entries()) {
        await tx
          .update(stages)
          .set({ position })
          .where(and(eq(stages.organizationId, ctx.organizationId), eq(stages.id, row.id)));
      }
    });
    revalidateCrm();
    return { movedTo: target.id };
  });
}
