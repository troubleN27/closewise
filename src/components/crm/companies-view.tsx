"use client";

import { ImportButton, type ImportMode } from "@/components/crm/import-dialog";
import { useCallback, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Building2Icon, PlusIcon } from "lucide-react";
import type { RowSelectionState } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BulkActions } from "@/components/crm/bulk-actions";
import { CompanySheet } from "@/components/crm/company-sheet";
import { DataTable, type SortState, type TableColumn } from "@/components/crm/data-table";
import { EmptyState } from "@/components/crm/empty-state";
import { LocalDate } from "@/components/crm/local-date";
import {
  ColumnsMenu,
  CreatedRange,
  ExportButton,
  ListPagination,
  ResetFiltersButton,
  SearchInput,
} from "@/components/crm/list-controls";
import { OwnerSelect, type MemberOption } from "@/components/crm/owner-select";
import { useListQuery } from "@/components/crm/use-list-query";
import { Link } from "@/i18n/navigation";
import { COMPANY_SIZES } from "@/lib/crm-constants";
import type { CompanyFilters } from "@/lib/crm-filters";
import { assignCompanies, deleteCompanies } from "@/server/company-actions";
import type { CompanyRow } from "@/server/companies";

type Props = {
  slug: string;
  locale: string;
  rows: CompanyRow[];
  total: number;
  filters: CompanyFilters;
  filtered: boolean;
  hasAny: boolean;
  members: MemberOption[];
  currentUserId: string;
  canDelete: boolean;
  importMode: ImportMode;
};

const ALL = "__all__";

export function CompaniesView(props: Props) {
  const { slug, locale, rows, total, filters, filtered, hasAny, members, currentUserId, canDelete, importMode } = props;
  const t = useTranslations("app.companies");
  const tFields = useTranslations("app.companies.fields");
  const tSizes = useTranslations("app.companies.sizes");
  const tTable = useTranslations("app.table");
  const { searchParams, setQuery, pending } = useListQuery();
  const [creating, setCreating] = useState(false);
  const [selection, setSelection] = useState<RowSelectionState>({});
  const [selectionKey, setSelectionKey] = useState(searchParams.toString());

  if (selectionKey !== searchParams.toString()) {
    setSelectionKey(searchParams.toString());
    setSelection({});
  }

  const selectedIds = Object.keys(selection).filter((id) => selection[id]);
  const sort = useMemo<SortState>(() => ({ sort: filters.sort, dir: filters.dir }), [filters.sort, filters.dir]);
  const onSort = useCallback((next: SortState) => setQuery({ sort: next.sort, dir: next.dir }), [setQuery]);

  const columns = useMemo<TableColumn<CompanyRow>[]>(
    () => [
      {
        id: "name",
        header: tFields("name"),
        sortKey: "name",
        required: true,
        className: "min-w-44",
        cell: (row) => (
          <Link href={`/app/${slug}/companies/${row.id}`} className="font-medium hover:underline">
            {row.name}
          </Link>
        ),
      },
      {
        id: "website",
        header: tFields("website"),
        cell: (row) =>
          row.website ? (
            <a href={row.website} target="_blank" rel="noopener noreferrer nofollow" className="text-muted-foreground hover:underline">
              {row.website.replace(/^https?:\/\//, "")}
            </a>
          ) : (
            <Empty />
          ),
      },
      { id: "industry", header: tFields("industry"), sortKey: "industry", cell: (row) => row.industry ?? <Empty /> },
      { id: "size", header: tFields("size"), sortKey: "size", cell: (row) => (row.size ? tSizes(row.size) : <Empty />) },
      { id: "contactCount", header: tFields("contactCount"), cell: (row) => row.contactCount, className: "text-right tabular-nums" },
      { id: "address", header: tFields("address"), hiddenByDefault: true, cell: (row) => row.address ?? <Empty /> },
      { id: "owner", header: tFields("owner"), sortKey: "owner", cell: (row) => row.ownerName ?? <Empty /> },
      {
        id: "createdAt",
        header: tFields("createdAt"),
        sortKey: "createdAt",
        className: "whitespace-nowrap",
        cell: (row) => <LocalDate value={row.createdAt} />,
      },
    ],
    [slug, tFields, tSizes],
  );

  const exportHref = `/${locale}/app/${slug}/companies/export${searchParams.size ? `?${searchParams.toString()}` : ""}`;

  if (!hasAny) {
    return (
      <>
        <EmptyState
          icon={Building2Icon}
          title={t("empty.title")}
          text={t("empty.text")}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => setCreating(true)}>
                <PlusIcon aria-hidden />
                {t("new")}
              </Button>
              <ImportButton slug={slug} entity="companies" mode={importMode} />
            </div>
          }
        />
        <CompanySheet slug={slug} open={creating} onOpenChange={setCreating} members={members} currentUserId={currentUserId} />
      </>
    );
  }

  return (
    <div className="grid gap-4 p-4 sm:p-6 md:px-7">
      <DataTable
        rows={rows}
        columns={columns}
        storageKey={`closewise:columns:${slug}:companies`}
        sort={sort}
        onSort={onSort}
        selection={selection}
        onSelectionChange={setSelection}
        busy={pending}
        renderToolbar={(api) => (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput value={filters.q ?? ""} onChange={(q) => setQuery({ q })} placeholder={t("searchPlaceholder")} />
              <div className="ml-auto flex gap-2">
                <ColumnsMenu api={api} />
                <ExportButton href={exportHref} />
                <ImportButton slug={slug} entity="companies" mode={importMode} />
                <Button onClick={() => setCreating(true)}>
                  <PlusIcon aria-hidden />
                  <span className="hidden sm:inline">{t("new")}</span>
                  <span className="sr-only sm:hidden">{t("new")}</span>
                </Button>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label={tTable("filters")}>
              <OwnerSelect
                members={members}
                currentUserId={currentUserId}
                value={filters.owner ?? null}
                onChange={(owner) => setQuery({ owner })}
                emptyLabel={tTable("anyOwner")}
                className="w-full sm:w-44"
                aria-label={tFields("owner")}
              />
              <IndustryFilter value={filters.industry ?? ""} onChange={(industry) => setQuery({ industry })} />
              <Select value={filters.size ?? ALL} onValueChange={(value) => setQuery({ size: value === ALL ? null : value })}>
                <SelectTrigger className="w-full sm:w-48" aria-label={tFields("size")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>{t("anySize")}</SelectItem>
                  {COMPANY_SIZES.map((size) => (
                    <SelectItem key={size} value={size}>
                      {tSizes(size)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <CreatedRange from={filters.from} to={filters.to} onChange={(range) => setQuery(range)} />
              {filtered ? (
                <ResetFiltersButton onClick={() => setQuery({ q: null, owner: null, industry: null, size: null, from: null, to: null })} />
              ) : null}
            </div>
            <BulkActions
              selectedIds={selectedIds}
              onClear={() => setSelection({})}
              members={members}
              currentUserId={currentUserId}
              onAssign={(ownerId) => assignCompanies(slug, { ids: selectedIds, ownerId })}
              onDelete={canDelete ? () => deleteCompanies(slug, selectedIds) : undefined}
              deleteTitle={t("deleteMany.title")}
              deleteText={t("deleteMany.text", { count: selectedIds.length })}
            />
          </>
        )}
      />
      {rows.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          <span className="block font-medium text-foreground">{tTable("notFoundTitle")}</span>
          {tTable("notFoundText")}
        </p>
      ) : null}
      <ListPagination page={filters.page} total={total} onPage={(page) => setQuery({ page: String(page) })} />
      <CompanySheet slug={slug} open={creating} onOpenChange={setCreating} members={members} currentUserId={currentUserId} />
    </div>
  );
}

function IndustryFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const t = useTranslations("app.companies");
  return (
    <div className="w-full sm:w-40 [&>div]:w-full">
      <SearchInput value={value} onChange={onChange} placeholder={t("industryPlaceholder")} label={t("fields.industry")} />
    </div>
  );
}

function Empty() {
  const t = useTranslations("app.table");
  return <span className="text-muted-foreground">{t("noValue")}</span>;
}
