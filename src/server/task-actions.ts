"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { tasks } from "@/db/schema";
import { ActionError, workspaceAction, type WorkspaceContext } from "@/lib/access";
import { deleteActivities, recordActivity } from "@/lib/activity";
import { diffFields } from "@/lib/changes";
import { canDeleteTask } from "@/lib/permissions";
import { taskSchema, type TaskData } from "@/lib/validations/deals";
import { assertCompany, assertContact, assertDeal, assertMember, parseInput, readableChanges } from "@/server/crm-refs";

const TRACKED_FIELDS = ["title", "type", "dueAt", "assigneeId", "dealId", "contactId", "companyId"] as const;

function revalidateCrm() {
  revalidatePath("/[locale]/app/[workspace]", "layout");
}

async function findTask(ctx: WorkspaceContext, id: string) {
  const [row] = await db
    .select()
    .from(tasks)
    .where(and(eq(tasks.organizationId, ctx.organizationId), eq(tasks.id, id)))
    .limit(1);
  if (!row) throw new ActionError("NOT_FOUND");
  return row;
}

async function checkRefs(ctx: WorkspaceContext, data: TaskData) {
  await Promise.all([
    assertMember(ctx, data.assigneeId),
    assertDeal(ctx, data.dealId),
    assertContact(ctx, data.contactId),
    assertCompany(ctx, data.companyId),
  ]);
}

/** Dates become ISO strings so changes compare by value and stay readable in the feed. */
const comparable = (task: Partial<TaskData>) => ({ ...task, dueAt: task.dueAt ? task.dueAt.toISOString() : null });

export async function createTask(slug: string, input: unknown) {
  return workspaceAction(slug, { action: "record.create" }, async (ctx) => {
    const data = parseInput(taskSchema, input);
    await checkRefs(ctx, data);
    const id = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(tasks)
        .values({ ...data, organizationId: ctx.organizationId, createdBy: ctx.userId })
        .returning({ id: tasks.id });
      await recordActivity(tx, ctx, { entityType: "task", entityId: row.id, action: "created", meta: { title: data.title } });
      return row.id;
    });
    revalidateCrm();
    return { id };
  });
}

export async function updateTask(slug: string, id: unknown, input: unknown) {
  return workspaceAction(slug, { action: "record.edit" }, async (ctx) => {
    const taskId = parseInput(z.uuid(), id);
    const data = parseInput(taskSchema, input);
    const current = await findTask(ctx, taskId);
    await checkRefs(ctx, data);
    const changes = await readableChanges(ctx, diffFields(comparable(current), comparable(data), TRACKED_FIELDS));
    await db.transaction(async (tx) => {
      await tx
        .update(tasks)
        .set(data)
        .where(and(eq(tasks.organizationId, ctx.organizationId), eq(tasks.id, taskId)));
      if (changes.length > 0) {
        await recordActivity(tx, ctx, {
          entityType: "task",
          entityId: taskId,
          action: "updated",
          meta: { title: data.title, changes },
        });
      }
    });
    revalidateCrm();
    return { id: taskId };
  });
}

/** Marks a task done or not done (one-click checkbox, PRD §8.4). */
export async function setTaskCompleted(slug: string, id: unknown, completed: unknown) {
  return workspaceAction(slug, { action: "record.edit" }, async (ctx) => {
    const taskId = parseInput(z.uuid(), id);
    const done = parseInput(z.boolean(), completed);
    const task = await findTask(ctx, taskId);
    if (Boolean(task.completedAt) === done) return { id: taskId, completedAt: task.completedAt };

    const completedAt = done ? new Date() : null;
    await db.transaction(async (tx) => {
      await tx
        .update(tasks)
        .set({ completedAt })
        .where(and(eq(tasks.organizationId, ctx.organizationId), eq(tasks.id, taskId)));
      await recordActivity(tx, ctx, {
        entityType: "task",
        entityId: taskId,
        action: done ? "task_completed" : "task_reopened",
        meta: { title: task.title },
      });
    });
    revalidateCrm();
    return { id: taskId, completedAt };
  });
}

/** Members delete tasks they created or are assigned to; admins and the owner delete any. */
export async function deleteTask(slug: string, id: unknown) {
  return workspaceAction(slug, { action: "record.view" }, async (ctx) => {
    const task = await findTask(ctx, parseInput(z.uuid(), id));
    if (!canDeleteTask(ctx.role, ctx.userId, task)) throw new ActionError("FORBIDDEN");
    await db.transaction(async (tx) => {
      await tx.delete(tasks).where(and(eq(tasks.organizationId, ctx.organizationId), eq(tasks.id, task.id)));
      await deleteActivities(tx, ctx, "task", [task.id]);
    });
    revalidateCrm();
    return { id: task.id };
  });
}
