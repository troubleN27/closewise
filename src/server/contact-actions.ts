"use server";

import { and, eq, inArray, not, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { contacts } from "@/db/schema";
import { ActionError, workspaceAction } from "@/lib/access";
import { deleteActivities, recordActivity } from "@/lib/activity";
import { diffFields } from "@/lib/changes";
import { assertLimit } from "@/lib/limits";
import {
  bulkOwnerSchema,
  bulkTagSchema,
  contactSchema,
  idsSchema,
  type ContactData,
} from "@/lib/validations/crm";
import { searchCompanyOptions } from "@/server/companies";
import { findDuplicateContact, type DuplicateContact } from "@/server/contacts";
import { assertCompany, assertMember, displayNames, ownIds, parseInput, readableChanges } from "@/server/crm-refs";
import { z } from "zod";

const TRACKED_FIELDS = [
  "firstName",
  "lastName",
  "email",
  "phone",
  "position",
  "companyId",
  "source",
  "tags",
  "ownerId",
] as const satisfies readonly (keyof ContactData)[];

function revalidateCrm() {
  revalidatePath("/[locale]/app/[workspace]", "layout");
}

export type SaveContactResult = { status: "saved"; id: string } | { status: "duplicate"; duplicate: DuplicateContact };

const saveOptions = z.object({ force: z.boolean().optional() });

/** Creates a contact; warns about a duplicate (same email or phone) unless `force` is set. */
export async function createContact(slug: string, input: unknown, options?: unknown) {
  return workspaceAction(slug, { action: "record.create" }, async (ctx): Promise<SaveContactResult> => {
    const data = parseInput(contactSchema, input);
    const { force } = parseInput(saveOptions, options ?? {});
    await Promise.all([
      assertCompany(ctx, data.companyId),
      assertMember(ctx, data.ownerId),
      assertLimit(ctx, "contacts"),
    ]);

    if (!force) {
      const duplicate = await findDuplicateContact(ctx, data);
      if (duplicate) return { status: "duplicate", duplicate };
    }

    const id = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(contacts)
        .values({ ...data, organizationId: ctx.organizationId, createdBy: ctx.userId })
        .returning({ id: contacts.id });
      await recordActivity(tx, ctx, { entityType: "contact", entityId: row.id, action: "created" });
      return row.id;
    });
    revalidateCrm();
    return { status: "saved", id };
  });
}

export async function updateContact(slug: string, id: unknown, input: unknown, options?: unknown) {
  return workspaceAction(slug, { action: "record.edit" }, async (ctx): Promise<SaveContactResult> => {
    const contactId = parseInput(z.uuid(), id);
    const data = parseInput(contactSchema, input);
    const { force } = parseInput(saveOptions, options ?? {});

    const [current] = await db
      .select()
      .from(contacts)
      .where(and(eq(contacts.organizationId, ctx.organizationId), eq(contacts.id, contactId)))
      .limit(1);
    if (!current) throw new ActionError("NOT_FOUND");
    await Promise.all([assertCompany(ctx, data.companyId), assertMember(ctx, data.ownerId)]);

    const contactChanged =
      (data.email ?? null) !== (current.email ?? null) || (data.phone ?? null) !== (current.phone ?? null);
    if (!force && contactChanged) {
      const duplicate = await findDuplicateContact(ctx, data, contactId);
      if (duplicate) return { status: "duplicate", duplicate };
    }

    const changes = await readableChanges(ctx, diffFields(current, data, TRACKED_FIELDS));
    await db.transaction(async (tx) => {
      await tx
        .update(contacts)
        .set(data)
        .where(and(eq(contacts.organizationId, ctx.organizationId), eq(contacts.id, contactId)));
      if (changes.length > 0) {
        await recordActivity(tx, ctx, { entityType: "contact", entityId: contactId, action: "updated", meta: { changes } });
      }
    });
    revalidateCrm();
    return { status: "saved", id: contactId };
  });
}

/** Deletes contacts (admin+). Their deals and tasks stay with the link cleared; notes go with them. */
export async function deleteContacts(slug: string, ids: unknown) {
  return workspaceAction(slug, { action: "record.delete" }, async (ctx) => {
    const own = await ownIds(ctx, contacts, parseInput(idsSchema, ids));
    if (own.length === 0) throw new ActionError("NOT_FOUND");
    await db.transaction(async (tx) => {
      await tx.delete(contacts).where(and(eq(contacts.organizationId, ctx.organizationId), inArray(contacts.id, own)));
      await deleteActivities(tx, ctx, "contact", own);
    });
    revalidateCrm();
    return { count: own.length };
  });
}

export async function assignContacts(slug: string, input: unknown) {
  return workspaceAction(slug, { action: "record.edit" }, async (ctx) => {
    const data = parseInput(bulkOwnerSchema, input);
    await assertMember(ctx, data.ownerId);
    const name = await displayNames(ctx, { users: [data.ownerId] });

    const count = await db.transaction(async (tx) => {
      const current = await tx
        .select({ id: contacts.id, ownerId: contacts.ownerId })
        .from(contacts)
        .where(and(eq(contacts.organizationId, ctx.organizationId), inArray(contacts.id, data.ids)));
      const changed = current.filter((row) => row.ownerId !== data.ownerId);
      if (changed.length === 0) return 0;

      const names = await displayNames(ctx, { users: changed.map((row) => row.ownerId) });
      await tx
        .update(contacts)
        .set({ ownerId: data.ownerId })
        .where(
          and(
            eq(contacts.organizationId, ctx.organizationId),
            inArray(
              contacts.id,
              changed.map((row) => row.id),
            ),
          ),
        );
      await recordActivity(
        tx,
        ctx,
        changed.map((row) => ({
          entityType: "contact" as const,
          entityId: row.id,
          action: "updated" as const,
          meta: { changes: [{ field: "owner", from: names(row.ownerId), to: name(data.ownerId) }] },
        })),
      );
      return changed.length;
    });
    if (count === 0 && data.ids.length > 0) {
      const own = await ownIds(ctx, contacts, data.ids);
      if (own.length === 0) throw new ActionError("NOT_FOUND");
    }
    revalidateCrm();
    return { count };
  });
}

export async function tagContacts(slug: string, input: unknown) {
  return workspaceAction(slug, { action: "record.edit" }, async (ctx) => {
    const data = parseInput(bulkTagSchema, input);
    const tag = data.tag.replace(/\s+/g, " ");
    const updated = await db.transaction(async (tx) => {
      const rows = await tx
        .update(contacts)
        .set({ tags: sql`array_append(${contacts.tags}, ${tag}::text)` })
        .where(
          and(
            eq(contacts.organizationId, ctx.organizationId),
            inArray(contacts.id, data.ids),
            // Skip contacts that already have the tag (case-insensitive) or are at the tag limit.
            not(sql`exists (select 1 from unnest(${contacts.tags}) t where lower(t) = lower(${tag}))`),
            sql`cardinality(${contacts.tags}) < 20`,
          ),
        )
        .returning({ id: contacts.id });
      await recordActivity(
        tx,
        ctx,
        rows.map((row) => ({
          entityType: "contact" as const,
          entityId: row.id,
          action: "updated" as const,
          meta: { changes: [{ field: "tagAdded", from: null, to: tag }] },
        })),
      );
      return rows.length;
    });
    revalidateCrm();
    return { count: updated };
  });
}

/** Company picker in contact forms and filters. */
export async function findCompanyOptions(slug: string, query: unknown) {
  return workspaceAction(slug, { action: "record.view" }, async (ctx) =>
    searchCompanyOptions(ctx, typeof query === "string" ? query : ""),
  );
}
