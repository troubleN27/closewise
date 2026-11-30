import "server-only";
import { and, desc, eq, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { activities, contacts, deals, tasks, user } from "@/db/schema";
import type { WorkspaceContext } from "@/lib/access";

/**
 * Activity feed of a card (PRD §8.1–8.3): the record's own entries plus those of related deals and
 * tasks (stage changes, completed tasks); a company also shows its contacts, a deal its tasks.
 */
export async function listActivityFeed(
  ctx: WorkspaceContext,
  entityType: "contact" | "company" | "deal",
  entityId: string,
  limit = 100,
) {
  const org = ctx.organizationId;
  const linkColumn = (table: typeof deals | typeof tasks) => {
    if (entityType === "contact") return table.contactId;
    if (entityType === "company") return table.companyId;
    return tasks.dealId;
  };
  const related = (table: typeof deals | typeof tasks, type: "deal" | "task") =>
    and(
      eq(activities.entityType, type),
      sql`${activities.entityId} in (select ${table.id} from ${table}
        where ${table.organizationId} = ${org}
        and ${linkColumn(table)} = ${entityId})`,
    )!;

  const scopes: SQL[] = [and(eq(activities.entityType, entityType), eq(activities.entityId, entityId))!, related(tasks, "task")];
  if (entityType !== "deal") scopes.push(related(deals, "deal"));
  if (entityType === "company") {
    scopes.push(
      and(
        eq(activities.entityType, "contact"),
        sql`${activities.entityId} in (select ${contacts.id} from ${contacts}
          where ${contacts.organizationId} = ${org} and ${contacts.companyId} = ${entityId})`,
      )!,
    );
  }

  return db
    .select({
      id: activities.id,
      entityType: activities.entityType,
      entityId: activities.entityId,
      action: activities.action,
      meta: activities.meta,
      createdAt: activities.createdAt,
      actorName: user.name,
      actorImage: user.image,
      // Name of a related contact (company feed); deals and tasks keep their title in `meta.title`.
      contactName: sql<string | null>`trim(${contacts.firstName} || ' ' || coalesce(${contacts.lastName}, ''))`,
    })
    .from(activities)
    .leftJoin(user, eq(user.id, activities.actorId))
    .leftJoin(
      contacts,
      and(
        eq(activities.entityType, "contact"),
        eq(contacts.id, activities.entityId),
        eq(contacts.organizationId, org),
      ),
    )
    .where(and(eq(activities.organizationId, org), or(...scopes)))
    .orderBy(desc(activities.createdAt), desc(activities.id))
    .limit(limit);
}
export type ActivityRow = Awaited<ReturnType<typeof listActivityFeed>>[number];
