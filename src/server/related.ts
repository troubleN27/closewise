import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { deals, stages } from "@/db/schema";
import type { WorkspaceContext } from "@/lib/access";

type Link = { contactId: string } | { companyId: string };

function dealLink(link: Link) {
  return "contactId" in link ? eq(deals.contactId, link.contactId) : eq(deals.companyId, link.companyId);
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
