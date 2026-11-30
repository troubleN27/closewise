import "server-only";
import { and, asc, count, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { companies, contacts, user } from "@/db/schema";
import type { WorkspaceContext } from "@/lib/access";
import { PAGE_SIZE } from "@/lib/crm-constants";
import type { CompanyFilters } from "@/lib/crm-filters";
import { createdBetween, likePattern } from "@/server/crm-refs";

const owner = alias(user, "owner");

/** Size buckets in their natural order (for sorting). */
const sizeRank = sql`array_position(array['1-10','11-50','51-200','201-1000','1000+']::text[], ${companies.size})`;

function companyConditions(ctx: WorkspaceContext, filters: Omit<CompanyFilters, "sort" | "dir" | "page">) {
  const conditions: SQL[] = [eq(companies.organizationId, ctx.organizationId)];
  if (filters.q) {
    const pattern = likePattern(filters.q);
    conditions.push(or(ilike(companies.name, pattern), ilike(companies.website, pattern), ilike(companies.address, pattern))!);
  }
  if (filters.owner) conditions.push(eq(companies.ownerId, filters.owner));
  if (filters.industry) conditions.push(ilike(companies.industry, likePattern(filters.industry)));
  if (filters.size) conditions.push(eq(companies.size, filters.size));
  conditions.push(...createdBetween(companies.createdAt, filters.from, filters.to));
  return and(...conditions)!;
}

function companyOrder(filters: Pick<CompanyFilters, "sort" | "dir">) {
  const dir = sql.raw(filters.dir === "asc" ? "asc" : "desc");
  switch (filters.sort) {
    case "name":
      return [sql`lower(${companies.name}) ${dir}`];
    case "industry":
      return [sql`lower(${companies.industry}) ${dir} nulls last`];
    case "size":
      return [sql`${sizeRank} ${dir} nulls last`];
    case "owner":
      return [sql`lower(${owner.name}) ${dir} nulls last`];
    default:
      return [filters.dir === "asc" ? asc(companies.createdAt) : desc(companies.createdAt)];
  }
}

const contactCount = sql<number>`(select count(*)::int from ${contacts}
  where ${contacts.companyId} = ${companies.id} and ${contacts.organizationId} = ${companies.organizationId})`;

const listColumns = {
  id: companies.id,
  name: companies.name,
  website: companies.website,
  industry: companies.industry,
  size: companies.size,
  address: companies.address,
  ownerId: companies.ownerId,
  ownerName: owner.name,
  contactCount,
  createdAt: companies.createdAt,
};

function selectCompanies(ctx: WorkspaceContext, filters: CompanyFilters) {
  return db
    .select(listColumns)
    .from(companies)
    .leftJoin(owner, eq(owner.id, companies.ownerId))
    .where(companyConditions(ctx, filters))
    .orderBy(...companyOrder(filters), desc(companies.id));
}

export async function listCompanies(ctx: WorkspaceContext, filters: CompanyFilters) {
  const [rows, [{ total }]] = await Promise.all([
    selectCompanies(ctx, filters).limit(PAGE_SIZE).offset((filters.page - 1) * PAGE_SIZE),
    db.select({ total: count() }).from(companies).where(companyConditions(ctx, filters)),
  ]);
  return { rows, total };
}
export type CompanyRow = Awaited<ReturnType<typeof listCompanies>>["rows"][number];

export async function exportCompanies(ctx: WorkspaceContext, filters: CompanyFilters, limit = 20_000) {
  return selectCompanies(ctx, filters).limit(limit);
}

export async function hasCompanies(ctx: WorkspaceContext) {
  const [row] = await db
    .select({ id: companies.id })
    .from(companies)
    .where(eq(companies.organizationId, ctx.organizationId))
    .limit(1);
  return Boolean(row);
}

export async function getCompany(ctx: WorkspaceContext, id: string) {
  const [row] = await db
    .select({ ...listColumns, notes: companies.notes, updatedAt: companies.updatedAt })
    .from(companies)
    .leftJoin(owner, eq(owner.id, companies.ownerId))
    .where(and(eq(companies.organizationId, ctx.organizationId), eq(companies.id, id)))
    .limit(1);
  return row ?? null;
}
export type CompanyDetails = NonNullable<Awaited<ReturnType<typeof getCompany>>>;

export type CompanyOption = { id: string; name: string };

/** Companies for pickers: prefix matches first, then other matches. */
export async function searchCompanyOptions(ctx: WorkspaceContext, query: string, limit = 20): Promise<CompanyOption[]> {
  const q = query.trim().slice(0, 100);
  const conditions: SQL[] = [eq(companies.organizationId, ctx.organizationId)];
  if (q) conditions.push(ilike(companies.name, likePattern(q)));
  return db
    .select({ id: companies.id, name: companies.name })
    .from(companies)
    .where(and(...conditions))
    .orderBy(
      q ? sql`case when ${companies.name} ilike ${likePattern(q, "prefix")} then 0 else 1 end` : sql`1`,
      asc(sql`lower(${companies.name})`),
    )
    .limit(limit);
}

export async function getCompanyOption(ctx: WorkspaceContext, id: string | undefined): Promise<CompanyOption | null> {
  if (!id) return null;
  const [row] = await db
    .select({ id: companies.id, name: companies.name })
    .from(companies)
    .where(and(eq(companies.organizationId, ctx.organizationId), eq(companies.id, id)))
    .limit(1);
  return row ?? null;
}
