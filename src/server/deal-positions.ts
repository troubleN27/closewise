import "server-only";
import { and, asc, eq, inArray, ne, sql } from "drizzle-orm";
import type { db } from "@/db";
import { deals } from "@/db/schema";
import type { WorkspaceContext } from "@/lib/access";
import { POSITION_STEP, insertIndex, placeAt, renumbered } from "@/lib/position";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Open deals of a kanban column in board order, optionally without one deal. */
export async function columnDeals(tx: Tx, ctx: WorkspaceContext, stageId: string, excludeId?: string) {
  const rows = await tx
    .select({ id: deals.id, position: deals.position })
    .from(deals)
    .where(
      and(
        eq(deals.organizationId, ctx.organizationId),
        eq(deals.stageId, stageId),
        eq(deals.status, "open"),
        excludeId ? ne(deals.id, excludeId) : undefined,
      ),
    )
    .orderBy(asc(deals.position), asc(deals.createdAt), asc(deals.id));
  return rows.map((row) => ({ id: row.id, position: Number(row.position) }));
}

/** Position after the last open deal of a column. */
export async function endPosition(tx: Tx, ctx: WorkspaceContext, stageId: string) {
  const [row] = await tx
    .select({ max: sql<string | null>`max(${deals.position})` })
    .from(deals)
    .where(and(eq(deals.organizationId, ctx.organizationId), eq(deals.stageId, stageId), eq(deals.status, "open")));
  return row?.max === null || row?.max === undefined ? POSITION_STEP : Number(row.max) + POSITION_STEP;
}

/**
 * Puts a deal into a column next to the given neighbours (SPEC §6.3). Usually only the moved deal
 * changes; when its neighbours have no room left, the whole column is re-spaced.
 */
export async function placeDeal(
  tx: Tx,
  ctx: WorkspaceContext,
  params: { dealId: string; stageId: string; prevId?: string | null; nextId?: string | null },
) {
  const column = await columnDeals(tx, ctx, params.stageId, params.dealId);
  const index = insertIndex(column, params.prevId, params.nextId);
  const placed = placeAt(column, index);
  if (!placed.renumber) return placed.position;

  const order = [...column.slice(0, index).map((d) => d.id), params.dealId, ...column.slice(index).map((d) => d.id)];
  const positions = renumbered(order.length);
  await Promise.all(
    order
      .filter((id) => id !== params.dealId)
      .map((id) =>
        tx
          .update(deals)
          .set({ position: String(positions[order.indexOf(id)]) })
          .where(and(eq(deals.organizationId, ctx.organizationId), eq(deals.id, id))),
      ),
  );
  return positions[index];
}

/** Moves deals to another stage (deleting a stage or pipeline); open ones go to the end of its column. */
export async function moveDealsToStage(
  tx: Tx,
  ctx: WorkspaceContext,
  params: { fromStageIds: string[]; toStage: { id: string; pipelineId: string } },
) {
  if (params.fromStageIds.length === 0) return [];
  const moved = await tx
    .select({ id: deals.id, title: deals.title, stageId: deals.stageId, status: deals.status })
    .from(deals)
    .where(and(eq(deals.organizationId, ctx.organizationId), inArray(deals.stageId, params.fromStageIds)))
    .orderBy(asc(deals.stageId), asc(deals.position), asc(deals.createdAt));
  if (moved.length === 0) return [];

  let next = await endPosition(tx, ctx, params.toStage.id);
  for (const deal of moved) {
    await tx
      .update(deals)
      .set({
        stageId: params.toStage.id,
        pipelineId: params.toStage.pipelineId,
        ...(deal.status === "open" ? { position: String(next) } : {}),
      })
      .where(and(eq(deals.organizationId, ctx.organizationId), eq(deals.id, deal.id)));
    if (deal.status === "open") next += POSITION_STEP;
  }
  return moved;
}
