import { COMPANY_SIZES, CONTACT_SOURCES, type CompanySize, type ContactSource } from "@/lib/crm-constants";

/**
 * List filters live in URL query parameters (SPEC §6.1) so a filtered list can be shared.
 * Parsing is tolerant: unknown or malformed values are dropped, never rejected.
 */
type RawParams = Record<string, string | string[] | undefined> | URLSearchParams;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function read(params: RawParams, key: string): string | undefined {
  const value = params instanceof URLSearchParams ? params.get(key) : params[key];
  const single = Array.isArray(value) ? value[0] : value;
  const trimmed = single?.trim();
  return trimmed ? trimmed : undefined;
}

function readUuid(params: RawParams, key: string) {
  const value = read(params, key);
  return value && UUID.test(value) ? value.toLowerCase() : undefined;
}

function readDate(params: RawParams, key: string) {
  const value = read(params, key);
  return value && DATE.test(value) && !Number.isNaN(Date.parse(value)) ? value : undefined;
}

function readEnum<T extends string>(params: RawParams, key: string, values: readonly T[]) {
  const value = read(params, key);
  return value && (values as readonly string[]).includes(value) ? (value as T) : undefined;
}

function readPage(params: RawParams) {
  const page = Number(read(params, "page"));
  return Number.isInteger(page) && page > 1 && page <= 10_000 ? page : 1;
}

export type SortDirection = "asc" | "desc";

export const CONTACT_SORTS = ["name", "email", "company", "owner", "createdAt"] as const;
export type ContactSort = (typeof CONTACT_SORTS)[number];

export type ContactFilters = {
  q?: string;
  owner?: string;
  tag?: string;
  source?: ContactSource;
  company?: string;
  from?: string;
  to?: string;
  sort: ContactSort;
  dir: SortDirection;
  page: number;
};

export const COMPANY_SORTS = ["name", "industry", "size", "owner", "createdAt"] as const;
export type CompanySort = (typeof COMPANY_SORTS)[number];

export type CompanyFilters = {
  q?: string;
  owner?: string;
  industry?: string;
  size?: CompanySize;
  from?: string;
  to?: string;
  sort: CompanySort;
  dir: SortDirection;
  page: number;
};

function common(params: RawParams) {
  return {
    q: read(params, "q")?.slice(0, 100),
    owner: readUuid(params, "owner"),
    from: readDate(params, "from"),
    to: readDate(params, "to"),
    dir: readEnum(params, "dir", ["asc", "desc"] as const) ?? "desc",
    page: readPage(params),
  };
}

export function parseContactFilters(params: RawParams): ContactFilters {
  return {
    ...common(params),
    tag: read(params, "tag")?.slice(0, 40),
    source: readEnum(params, "source", CONTACT_SOURCES),
    company: readUuid(params, "company"),
    sort: readEnum(params, "sort", CONTACT_SORTS) ?? "createdAt",
  };
}

export function parseCompanyFilters(params: RawParams): CompanyFilters {
  return {
    ...common(params),
    industry: read(params, "industry")?.slice(0, 80),
    size: readEnum(params, "size", COMPANY_SIZES),
    sort: readEnum(params, "sort", COMPANY_SORTS) ?? "createdAt",
  };
}

/** Whether anything narrows the list (used to tell "no data yet" from "nothing found"). */
export function hasActiveFilters(filters: ContactFilters | CompanyFilters) {
  return Object.entries(filters).some(
    ([key, value]) => !["sort", "dir", "page"].includes(key) && value !== undefined,
  );
}

/** Query string with the given changes; changing filters resets the page. */
export function updateQuery(current: URLSearchParams, changes: Record<string, string | null | undefined>) {
  const next = new URLSearchParams(current);
  for (const [key, value] of Object.entries(changes)) {
    if (value === null || value === undefined || value === "") next.delete(key);
    else next.set(key, value);
  }
  if (!("page" in changes)) next.delete("page");
  return next;
}
