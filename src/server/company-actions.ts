"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { companies } from "@/db/schema";
import { ActionError, workspaceAction } from "@/lib/access";
import { deleteActivities, recordActivity } from "@/lib/activity";
import { diffFields } from "@/lib/changes";
import { bulkOwnerSchema, companySchema, idsSchema, type CompanyData } from "@/lib/validations/crm";
import { assertMember, displayNames, ownIds, parseInput, readableChanges } from "@/server/crm-refs";

const TRACKED_FIELDS = ["name", "website", "industry", "size", "address", "ownerId"] as const satisfies readonly (keyof CompanyData)[];

function revalidateCrm() {
  revalidatePath("/[locale]/app/[workspace]", "layout");
}

export async function createCompany(slug: string, input: unknown) {
  return workspaceAction(slug, { action: "record.create" }, async (ctx) => {
    const data = parseInput(companySchema, input);
    await assertMember(ctx, data.ownerId);
    const id = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(companies)
        .values({ ...data, organizationId: ctx.organizationId, createdBy: ctx.userId })
        .returning({ id: companies.id });
      await recordActivity(tx, ctx, { entityType: "company", entityId: row.id, action: "created" });
      return row.id;
    });
    revalidateCrm();
    return { id, name: data.name };
  });
}

export async function updateCompany(slug: string, id: unknown, input: unknown) {
  return workspaceAction(slug, { action: "record.edit" }, async (ctx) => {
    const companyId = parseInput(z.uuid(), id);
    const data = parseInput(companySchema, input);
    const [current] = await db
      .select()
      .from(companies)
      .where(and(eq(companies.organizationId, ctx.organizationId), eq(companies.id, companyId)))
      .limit(1);
    if (!current) throw new ActionError("NOT_FOUND");
    await assertMember(ctx, data.ownerId);

    const changes = await readableChanges(ctx, diffFields(current, data, TRACKED_FIELDS));
    await db.transaction(async (tx) => {
      await tx
        .update(companies)
        .set(data)
        .where(and(eq(companies.organizationId, ctx.organizationId), eq(companies.id, companyId)));
      if (changes.length > 0) {
        await recordActivity(tx, ctx, { entityType: "company", entityId: companyId, action: "updated", meta: { changes } });
      }
    });
    revalidateCrm();
    return { id: companyId };
  });
}

/** Deletes companies (admin+). Contacts, deals and tasks stay with the link cleared; notes go with them. */
export async function deleteCompanies(slug: string, ids: unknown) {
  return workspaceAction(slug, { action: "record.delete" }, async (ctx) => {
    const own = await ownIds(ctx, companies, parseInput(idsSchema, ids));
    if (own.length === 0) throw new ActionError("NOT_FOUND");
    await db.transaction(async (tx) => {
      await tx.delete(companies).where(and(eq(companies.organizationId, ctx.organizationId), inArray(companies.id, own)));
      await deleteActivities(tx, ctx, "company", own);
    });
    revalidateCrm();
    return { count: own.length };
  });
}

export async function assignCompanies(slug: string, input: unknown) {
  return workspaceAction(slug, { action: "record.edit" }, async (ctx) => {
    const data = parseInput(bulkOwnerSchema, input);
    await assertMember(ctx, data.ownerId);
    const current = await db
      .select({ id: companies.id, ownerId: companies.ownerId })
      .from(companies)
      .where(and(eq(companies.organizationId, ctx.organizationId), inArray(companies.id, data.ids)));
    if (current.length === 0) throw new ActionError("NOT_FOUND");
    const changed = current.filter((row) => row.ownerId !== data.ownerId);
    const name = await displayNames(ctx, { users: [data.ownerId, ...changed.map((row) => row.ownerId)] });

    if (changed.length > 0) {
      await db.transaction(async (tx) => {
        await tx
          .update(companies)
          .set({ ownerId: data.ownerId })
          .where(
            and(
              eq(companies.organizationId, ctx.organizationId),
              inArray(
                companies.id,
                changed.map((row) => row.id),
              ),
            ),
          );
        await recordActivity(
          tx,
          ctx,
          changed.map((row) => ({
            entityType: "company" as const,
            entityId: row.id,
            action: "updated" as const,
            meta: { changes: [{ field: "owner", from: name(row.ownerId), to: name(data.ownerId) }] },
          })),
        );
      });
    }
    revalidateCrm();
    return { count: changed.length };
  });
}
