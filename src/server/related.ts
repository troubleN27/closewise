import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { deals, stages, tasks, user } from "@/db/schema";
import type { WorkspaceContext } from "@/lib/access";

type Link = { contactId: string } | { companyId: string };

function dealLink(link: Link) {
  return "contactId" in link ? eq(deals.contactId, link.contactId) : eq(deals.companyId, link.companyId);
}

function taskLink(link: Link) {
  return "contactId" in link ? eq(tasks.contactId, link.contactId) : eq(tasks.companyId, link.companyId);
}

/** Deals linked to a contact or company (card tab). */
export async function listLinkedDeals(ctx: WorkspaceContext, link: Link) {
  return db
    .select({
      id: deals.id,
      title: deals.title,
      amount: deals.amount,
      currency: deals.currency,
      status: deals.status,
      stageName: stages.name,
      expectedCloseDate: deals.expectedCloseDate,
    })
    .from(deals)
    .leftJoin(stages, and(eq(stages.id, deals.stageId), eq(stages.organizationId, ctx.organizationId)))
    .where(and(eq(deals.organizationId, ctx.organizationId), dealLink(link)))
    .orderBy(desc(deals.createdAt))
    .limit(100);
}
export type LinkedDeal = Awaited<ReturnType<typeof listLinkedDeals>>[number];

/** Tasks linked to a contact or company: open first (by due date), then completed. */
export async function listLinkedTasks(ctx: WorkspaceContext, link: Link) {
  return db
    .select({
      id: tasks.id,
      title: tasks.title,
      type: tasks.type,
      dueAt: tasks.dueAt,
      completedAt: tasks.completedAt,
      assigneeName: user.name,
    })
    .from(tasks)
    .leftJoin(user, eq(user.id, tasks.assigneeId))
    .where(and(eq(tasks.organizationId, ctx.organizationId), taskLink(link)))
    .orderBy(sql`${tasks.completedAt} is not null`, asc(tasks.dueAt), desc(tasks.createdAt))
    .limit(100);
}
export type LinkedTask = Awaited<ReturnType<typeof listLinkedTasks>>[number];
