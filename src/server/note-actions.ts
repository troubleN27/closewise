"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { notes } from "@/db/schema";
import { ActionError, can, workspaceAction, type WorkspaceContext } from "@/lib/access";
import { recordActivity } from "@/lib/activity";
import { addNoteSchema, updateNoteSchema } from "@/lib/validations/crm";
import { parseInput, recordExists } from "@/server/crm-refs";
import { findNote } from "@/server/notes";

function revalidateCrm() {
  revalidatePath("/[locale]/app/[workspace]", "layout");
}

const excerpt = (body: string) => (body.length > 120 ? `${body.slice(0, 117)}…` : body);

export async function addNote(slug: string, input: unknown) {
  return workspaceAction(slug, { action: "record.create" }, async (ctx) => {
    const data = parseInput(addNoteSchema, input);
    if (!(await recordExists(ctx, data.entityType, data.entityId))) throw new ActionError("NOT_FOUND");

    const id = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(notes)
        .values({
          organizationId: ctx.organizationId,
          body: data.body,
          authorId: ctx.userId,
          createdBy: ctx.userId,
          contactId: data.entityType === "contact" ? data.entityId : null,
          companyId: data.entityType === "company" ? data.entityId : null,
          dealId: data.entityType === "deal" ? data.entityId : null,
        })
        .returning({ id: notes.id });
      await recordActivity(tx, ctx, {
        entityType: data.entityType,
        entityId: data.entityId,
        action: "note_added",
        meta: { noteId: row.id, excerpt: excerpt(data.body) },
      });
      return row.id;
    });
    revalidateCrm();
    return { id };
  });
}

/** Authors manage their notes; admins and the owner manage anyone's (SPEC §4.2). */
async function manageableNote(ctx: WorkspaceContext, id: string) {
  const note = await findNote(ctx, id);
  if (!note) throw new ActionError("NOT_FOUND");
  if (note.authorId !== ctx.userId && !can(ctx.role, "note.manageOthers")) throw new ActionError("FORBIDDEN");
  return note;
}

export async function updateNote(slug: string, input: unknown) {
  return workspaceAction(slug, { action: "record.edit" }, async (ctx) => {
    const data = parseInput(updateNoteSchema, input);
    await manageableNote(ctx, data.id);
    await db
      .update(notes)
      .set({ body: data.body })
      .where(and(eq(notes.organizationId, ctx.organizationId), eq(notes.id, data.id)));
    revalidateCrm();
  });
}

export async function deleteNote(slug: string, id: unknown) {
  return workspaceAction(slug, { action: "record.edit" }, async (ctx) => {
    const noteId = parseInput(z.uuid(), id);
    await manageableNote(ctx, noteId);
    await db.delete(notes).where(and(eq(notes.organizationId, ctx.organizationId), eq(notes.id, noteId)));
    revalidateCrm();
  });
}
