import "server-only";
import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { companies, contacts, deals, tasks } from "@/db/schema";
import type { WorkspaceContext } from "@/lib/access";
import { prefixQuery } from "@/lib/search-query";
import { likePattern } from "@/server/crm-refs";

export const SEARCH_GROUP_LIMIT = 5;

/*
 * The tsvector expressions repeat those of the GIN indexes in src/db/schema.ts exactly,
 * so PostgreSQL can use the indexes.
 */
const contactVector = sql`to_tsvector('simple', coalesce(${contacts.firstName}, '') || ' ' || coalesce(${contacts.lastName}, '') || ' ' || coalesce(${contacts.email}, ''))`;
const companyVector = sql`to_tsvector('simple', coalesce(${companies.name}, ''))`;
const dealVector = sql`to_tsvector('simple', coalesce(${deals.title}, ''))`;
const taskVector = sql`to_tsvector('simple', coalesce(${tasks.title}, ''))`;

const contactName = sql<string>`trim(${contacts.firstName} || ' ' || coalesce(${contacts.lastName}, ''))`;

function matches(vector: SQL, tsquery: string | null, ...prefixed: SQL[]) {
  const conditions = [...prefixed];
  if (tsquery) conditions.unshift(sql`${vector} @@ to_tsquery('simple', ${tsquery})`);
  return or(...conditions)!;
}

/** Global search (SPEC §6.5): up to 5 contacts, companies, deals and tasks of the current workspace. */
export async function searchWorkspace(ctx: WorkspaceContext, text: string) {
  const q = text.trim().slice(0, 100);
  if (!q) return { contacts: [], companies: [], deals: [], tasks: [] };
  const tsquery = prefixQuery(q);
  const prefix = likePattern(q, "prefix");
  const org = ctx.organizationId;

  const [contactRows, companyRows, dealRows, taskRows] = await Promise.all([
    db
      .select({ id: contacts.id, name: contactName, email: contacts.email, companyName: companies.name })
      .from(contacts)
      .leftJoin(companies, and(eq(companies.id, contacts.companyId), eq(companies.organizationId, org)))
      .where(
        and(
          eq(contacts.organizationId, org),
          matches(contactVector, tsquery, ilike(contactName, prefix), ilike(contacts.email, prefix), ilike(contacts.lastName, prefix), ilike(contacts.phone, prefix)),
        ),
      )
      .orderBy(desc(contacts.updatedAt))
      .limit(SEARCH_GROUP_LIMIT),
    db
      .select({ id: companies.id, name: companies.name, industry: companies.industry })
      .from(companies)
      .where(and(eq(companies.organizationId, org), matches(companyVector, tsquery, ilike(companies.name, prefix))))
      .orderBy(desc(companies.updatedAt))
      .limit(SEARCH_GROUP_LIMIT),
    db
      .select({ id: deals.id, title: deals.title, amount: deals.amount, currency: deals.currency, status: deals.status })
      .from(deals)
      .where(and(eq(deals.organizationId, org), matches(dealVector, tsquery, ilike(deals.title, prefix))))
      .orderBy(sql`case when ${deals.status} = 'open' then 0 else 1 end`, desc(deals.updatedAt))
      .limit(SEARCH_GROUP_LIMIT),
    db
      .select({ id: tasks.id, title: tasks.title, type: tasks.type, dueAt: tasks.dueAt, completedAt: tasks.completedAt })
      .from(tasks)
      .where(and(eq(tasks.organizationId, org), matches(taskVector, tsquery, ilike(tasks.title, prefix))))
      .orderBy(sql`${tasks.completedAt} is not null`, desc(tasks.updatedAt))
      .limit(SEARCH_GROUP_LIMIT),
  ]);

  return {
    contacts: contactRows,
    companies: companyRows,
    deals: dealRows.map((row) => ({ ...row, amount: Number(row.amount) })),
    tasks: taskRows,
  };
}
export type SearchResults = Awaited<ReturnType<typeof searchWorkspace>>;
