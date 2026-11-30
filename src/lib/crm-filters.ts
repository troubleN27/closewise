import {
  COMPANY_SIZES,
  CONTACT_SOURCES,
  TASK_TYPES,
  type CompanySize,
  type ContactSource,
  type TaskType,
} from "@/lib/crm-constants";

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

export const DEAL_SORTS = ["title", "amount", "stage", "closeDate", "owner", "createdAt"] as const;
export type DealSort = (typeof DEAL_SORTS)[number];

/** Deal list status filter: open deals unless asked otherwise ("show closed", SPEC §6.3). */
export const DEAL_STATUS_FILTERS = ["open", "won", "lost", "closed", "all"] as const;
export type DealStatusFilter = (typeof DEAL_STATUS_FILTERS)[number];

export type DealFilters = {
  /** Board or list view of the deals page. */
  view: "board" | "list";
  pipeline?: string;
  q?: string;
  owner?: string;
  stage?: string;
  status?: DealStatusFilter;
  amountMin?: number;
  amountMax?: number;
  /** Expected close date range. */
  closeFrom?: string;
  closeTo?: string;
  sort: DealSort;
  dir: SortDirection;
  page: number;
};

/** Task list filters (PRD §8.4): "me" is the default assignee. */
export type TaskFilters = {
  assignee: "me" | "all" | string;
  type?: TaskType;
  /** Show completed tasks. */
  done: boolean;
  page: number;
};

function readAmount(params: RawParams, key: string) {
  const value = read(params, key)?.replace(",", ".");
  if (!value || !/^\d{1,12}(\.\d{1,2})?$/.test(value)) return undefined;
  return Number(value);
}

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

export function parseDealFilters(params: RawParams): DealFilters {
  const { q, owner, dir, page } = common(params);
  return {
    q,
    owner,
    dir,
    page,
    view: read(params, "view") === "list" ? "list" : "board",
    pipeline: readUuid(params, "pipeline"),
    stage: readUuid(params, "stage"),
    status: readEnum(params, "status", DEAL_STATUS_FILTERS),
    amountMin: readAmount(params, "amountMin"),
    amountMax: readAmount(params, "amountMax"),
    closeFrom: readDate(params, "closeFrom"),
    closeTo: readDate(params, "closeTo"),
    sort: readEnum(params, "sort", DEAL_SORTS) ?? "createdAt",
  };
}

export function parseTaskFilters(params: RawParams): TaskFilters {
  const assignee = read(params, "assignee");
  return {
    assignee: assignee === "all" ? "all" : (readUuid(params, "assignee") ?? "me"),
    type: readEnum(params, "type", TASK_TYPES),
    done: read(params, "done") === "1",
    page: readPage(params),
  };
}

/** Whether anything narrows the list (used to tell "no data yet" from "nothing found"). */
export function hasActiveFilters(filters: ContactFilters | CompanyFilters | DealFilters) {
  return Object.entries(filters).some(
    ([key, value]) => !["sort", "dir", "page", "view", "pipeline"].includes(key) && value !== undefined,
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

/** Dashboard periods (SPEC §8); boundaries are computed in the viewer's time zone. */
export const DASHBOARD_PERIODS = ["this_month", "last_month", "this_quarter", "this_year", "last_12_months"] as const;
export type DashboardPeriod = (typeof DASHBOARD_PERIODS)[number];

export type DashboardFilters = {
  period: DashboardPeriod;
  /** A pipeline id; undefined means all pipelines. */
  pipeline?: string;
  owner?: string;
};

export function parseDashboardFilters(params: RawParams): DashboardFilters {
  return {
    period: readEnum(params, "period", DASHBOARD_PERIODS) ?? "this_month",
    pipeline: readUuid(params, "pipeline"),
    owner: readUuid(params, "owner"),
  };
}
