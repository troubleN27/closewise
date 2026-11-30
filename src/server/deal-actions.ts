"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { deals } from "@/db/schema";
import { ActionError, workspaceAction, type WorkspaceContext } from "@/lib/access";
import { deleteActivities, recordActivity } from "@/lib/activity";
import { diffFields } from "@/lib/changes";
import { assertLimit, assertPipelineWritable } from "@/lib/limits";
import { bulkOwnerSchema, idsSchema } from "@/lib/validations/crm";
import { dealSchema, lostSchema, moveDealSchema, type DealData } from "@/lib/validations/deals";
import { searchContactOptions } from "@/server/contacts";
import {
  assertCompany,
  assertContact,
  assertMember,
  displayNames,
  findStage,
  ownIds,
  parseInput,
  readableChanges,
} from "@/server/crm-refs";
import { endPosition, placeDeal } from "@/server/deal-positions";
import { searchDealOptions } from "@/server/deals";

const TRACKED_FIELDS = [
  "title",
  "amount",
  "currency",
  "contactId",
  "companyId",
  "ownerId",
  "expectedCloseDate",
  "source",
] as const satisfies readonly (keyof DealData)[];

function revalidateCrm() {
  revalidatePath("/[locale]/app/[workspace]", "layout");
}

const amountText = (value: number) => value.toFixed(2);

async function findDeal(ctx: WorkspaceContext, id: string) {
  const [row] = await db
    .select()
    .from(deals)
    .where(and(eq(deals.organizationId, ctx.organizationId), eq(deals.id, id)))
    .limit(1);
  if (!row) throw new ActionError("NOT_FOUND");
  return row;
}

async function checkRefs(ctx: WorkspaceContext, data: DealData) {
  const [stage] = await Promise.all([
    findStage(ctx, data.stageId, data.pipelineId),
    assertContact(ctx, data.contactId),
    assertCompany(ctx, data.companyId),
    assertMember(ctx, data.ownerId),
  ]);
  return stage;
}

export async function createDeal(slug: string, input: unknown) {
  return workspaceAction(slug, { action: "record.create" }, async (ctx) => {
    const data = parseInput(dealSchema, input);
    const stage = await checkRefs(ctx, data);
    await Promise.all([assertPipelineWritable(ctx, data.pipelineId), assertLimit(ctx, "openDeals")]);
    const id = await db.transaction(async (tx) => {
      const position = await endPosition(tx, ctx, stage.id);
      const [row] = await tx
        .insert(deals)
        .values({
          ...data,
          amount: amountText(data.amount),
          position: String(position),
          organizationId: ctx.organizationId,
          createdBy: ctx.userId,
        })
        .returning({ id: deals.id });
      await recordActivity(tx, ctx, {
        entityType: "deal",
        entityId: row.id,
        action: "created",
        meta: { title: data.title, stageId: stage.id, stage: stage.name },
      });
      return row.id;
    });
    revalidateCrm();
    return { id };
  });
}

export async function updateDeal(slug: string, id: unknown, input: unknown) {
  return workspaceAction(slug, { action: "record.edit" }, async (ctx) => {
    const dealId = parseInput(z.uuid(), id);
    const data = parseInput(dealSchema, input);
    const current = await findDeal(ctx, dealId);
    const stage = await checkRefs(ctx, data);
    await Promise.all([
      assertPipelineWritable(ctx, current.pipelineId),
      data.pipelineId !== current.pipelineId ? assertPipelineWritable(ctx, data.pipelineId) : null,
    ]);
    const stageChanged = current.stageId !== stage.id;
    const changes = await readableChanges(
      ctx,
      diffFields({ ...current, amount: Number(current.amount) }, data, TRACKED_FIELDS),
    );
    const fromStage = stageChanged ? await findStage(ctx, current.stageId).catch(() => null) : null;

    await db.transaction(async (tx) => {
      const position = stageChanged && current.status === "open" ? String(await endPosition(tx, ctx, stage.id)) : undefined;
      await tx
        .update(deals)
        .set({ ...data, amount: amountText(data.amount), ...(position ? { position } : {}) })
        .where(and(eq(deals.organizationId, ctx.organizationId), eq(deals.id, dealId)));
      if (changes.length > 0) {
        await recordActivity(tx, ctx, {
          entityType: "deal",
          entityId: dealId,
          action: "updated",
          meta: { title: data.title, changes },
        });
      }
      if (stageChanged) {
        await recordActivity(tx, ctx, {
          entityType: "deal",
          entityId: dealId,
          action: "stage_changed",
          meta: {
            title: data.title,
            fromStageId: current.stageId,
            fromStage: fromStage?.name ?? null,
            toStageId: stage.id,
            toStage: stage.name,
          },
        });
      }
    });
    revalidateCrm();
    return { id: dealId };
  });
}

/**
 * Kanban drag and drop (SPEC §6.3): moves an open deal to a stage of its pipeline between two
 * neighbours. The server computes the fractional position, so a stale board cannot corrupt the order.
 */
export async function moveDeal(slug: string, input: unknown) {
  return workspaceAction(slug, { action: "record.edit" }, async (ctx) => {
    const data = parseInput(moveDealSchema, input);
    const deal = await findDeal(ctx, data.dealId);
    if (deal.status !== "open") throw new ActionError("DEAL_CLOSED");
    await assertPipelineWritable(ctx, deal.pipelineId);
    const stage = await findStage(ctx, data.stageId, deal.pipelineId);
    const fromStage = deal.stageId !== stage.id ? await findStage(ctx, deal.stageId).catch(() => null) : null;

    const position = await db.transaction(async (tx) => {
      const next = await placeDeal(tx, ctx, { ...data, stageId: stage.id });
      await tx
        .update(deals)
        .set({ stageId: stage.id, position: String(next) })
        .where(and(eq(deals.organizationId, ctx.organizationId), eq(deals.id, deal.id)));
      if (deal.stageId !== stage.id) {
        await recordActivity(tx, ctx, {
          entityType: "deal",
          entityId: deal.id,
          action: "stage_changed",
          meta: {
            title: deal.title,
            fromStageId: deal.stageId,
            fromStage: fromStage?.name ?? null,
            toStageId: stage.id,
            toStage: stage.name,
          },
        });
      }
      return next;
    });
    revalidateCrm();
    return { stageId: stage.id, position };
  });
}

export async function markDealWon(slug: string, id: unknown) {
  return workspaceAction(slug, { action: "record.edit" }, async (ctx) => {
    const deal = await findDeal(ctx, parseInput(z.uuid(), id));
    if (deal.status !== "open") throw new ActionError("DEAL_CLOSED");
    await assertPipelineWritable(ctx, deal.pipelineId);
    await db.transaction(async (tx) => {
      await tx
        .update(deals)
        .set({ status: "won", closedAt: new Date(), lostReason: null, lostComment: null })
        .where(and(eq(deals.organizationId, ctx.organizationId), eq(deals.id, deal.id)));
      await recordActivity(tx, ctx, {
        entityType: "deal",
        entityId: deal.id,
        action: "won",
        meta: { title: deal.title, stageId: deal.stageId, amount: deal.amount, currency: deal.currency },
      });
    });
    revalidateCrm();
    return { id: deal.id };
  });
}

export async function markDealLost(slug: string, id: unknown, input: unknown) {
  return workspaceAction(slug, { action: "record.edit" }, async (ctx) => {
    const deal = await findDeal(ctx, parseInput(z.uuid(), id));
    const data = parseInput(lostSchema, input);
    if (deal.status !== "open") throw new ActionError("DEAL_CLOSED");
    await assertPipelineWritable(ctx, deal.pipelineId);
    await db.transaction(async (tx) => {
      await tx
        .update(deals)
        .set({ status: "lost", closedAt: new Date(), lostReason: data.reason, lostComment: data.comment })
        .where(and(eq(deals.organizationId, ctx.organizationId), eq(deals.id, deal.id)));
      await recordActivity(tx, ctx, {
        entityType: "deal",
        entityId: deal.id,
        action: "lost",
        meta: { title: deal.title, stageId: deal.stageId, reason: data.reason, comment: data.comment },
      });
    });
    revalidateCrm();
    return { id: deal.id };
  });
}

/** Reopens a won or lost deal; it returns to the end of its stage column. */
export async function reopenDeal(slug: string, id: unknown) {
  return workspaceAction(slug, { action: "record.edit" }, async (ctx) => {
    const deal = await findDeal(ctx, parseInput(z.uuid(), id));
    if (deal.status === "open") throw new ActionError("DEAL_OPEN");
    await assertPipelineWritable(ctx, deal.pipelineId);
    // A reopened deal is an open deal again — it counts toward the Free limit (sample deals do not).
    if (!deal.isSample) await assertLimit(ctx, "openDeals");
    await db.transaction(async (tx) => {
      const position = await endPosition(tx, ctx, deal.stageId);
      await tx
        .update(deals)
        .set({ status: "open", closedAt: null, lostReason: null, lostComment: null, position: String(position) })
        .where(and(eq(deals.organizationId, ctx.organizationId), eq(deals.id, deal.id)));
      await recordActivity(tx, ctx, {
        entityType: "deal",
        entityId: deal.id,
        action: "reopened",
        meta: { title: deal.title, stageId: deal.stageId },
      });
    });
    revalidateCrm();
    return { id: deal.id };
  });
}

/** Deletes deals (admin+). Their tasks stay with the link cleared; notes go with them. */
export async function deleteDeals(slug: string, ids: unknown) {
  return workspaceAction(slug, { action: "record.delete" }, async (ctx) => {
    const own = await ownIds(ctx, deals, parseInput(idsSchema, ids));
    if (own.length === 0) throw new ActionError("NOT_FOUND");
    await db.transaction(async (tx) => {
      await tx.delete(deals).where(and(eq(deals.organizationId, ctx.organizationId), inArray(deals.id, own)));
      await deleteActivities(tx, ctx, "deal", own);
    });
    revalidateCrm();
    return { count: own.length };
  });
}

export async function assignDeals(slug: string, input: unknown) {
  return workspaceAction(slug, { action: "record.edit" }, async (ctx) => {
    const data = parseInput(bulkOwnerSchema, input);
    await assertMember(ctx, data.ownerId);
    const own = await ownIds(ctx, deals, data.ids);
    if (own.length === 0) throw new ActionError("NOT_FOUND");

    const count = await db.transaction(async (tx) => {
      const current = await tx
        .select({ id: deals.id, title: deals.title, ownerId: deals.ownerId })
        .from(deals)
        .where(and(eq(deals.organizationId, ctx.organizationId), inArray(deals.id, own)));
      const changed = current.filter((row) => row.ownerId !== data.ownerId);
      if (changed.length === 0) return 0;
      const names = await displayNames(ctx, { users: [data.ownerId, ...changed.map((row) => row.ownerId)] });
      await tx
        .update(deals)
        .set({ ownerId: data.ownerId })
        .where(
          and(
            eq(deals.organizationId, ctx.organizationId),
            inArray(
              deals.id,
              changed.map((row) => row.id),
            ),
          ),
        );
      await recordActivity(
        tx,
        ctx,
        changed.map((row) => ({
          entityType: "deal" as const,
          entityId: row.id,
          action: "updated" as const,
          meta: { title: row.title, changes: [{ field: "owner", from: names(row.ownerId), to: names(data.ownerId) }] },
        })),
      );
      return changed.length;
    });
    revalidateCrm();
    return { count };
  });
}

/** Contact picker in deal and task forms. */
export async function findContactOptions(slug: string, query: unknown) {
  return workspaceAction(slug, { action: "record.view" }, async (ctx) =>
    searchContactOptions(ctx, typeof query === "string" ? query : ""),
  );
}

/** Deal picker in task forms. */
export async function findDealOptions(slug: string, query: unknown) {
  return workspaceAction(slug, { action: "record.view" }, async (ctx) =>
    searchDealOptions(ctx, typeof query === "string" ? query : ""),
  );
}
