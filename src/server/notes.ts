import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { notes, user } from "@/db/schema";
import type { WorkspaceContext } from "@/lib/access";
import type { NoteParent } from "@/lib/validations/crm";

export function noteParentColumn(entityType: NoteParent) {
  return entityType === "contact" ? notes.contactId : entityType === "company" ? notes.companyId : notes.dealId;
}

/** Notes of one contact, company or deal, newest first. */
export async function listNotes(ctx: WorkspaceContext, entityType: NoteParent, entityId: string) {
  return db
    .select({
      id: notes.id,
      body: notes.body,
      authorId: notes.authorId,
      authorName: user.name,
      authorImage: user.image,
      createdAt: notes.createdAt,
      updatedAt: notes.updatedAt,
    })
    .from(notes)
    .leftJoin(user, eq(user.id, notes.authorId))
    .where(and(eq(notes.organizationId, ctx.organizationId), eq(noteParentColumn(entityType), entityId)))
    .orderBy(desc(notes.createdAt))
    .limit(200);
}
export type NoteRow = Awaited<ReturnType<typeof listNotes>>[number];

export async function findNote(ctx: WorkspaceContext, id: string) {
  const [row] = await db
    .select({
      id: notes.id,
      authorId: notes.authorId,
      contactId: notes.contactId,
      companyId: notes.companyId,
      dealId: notes.dealId,
    })
    .from(notes)
    .where(and(eq(notes.organizationId, ctx.organizationId), eq(notes.id, id)))
    .limit(1);
  return row ?? null;
}
