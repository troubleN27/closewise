"use client";

import { ImportButton, type ImportMode } from "@/components/crm/import-dialog";
import { useCallback, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { PlusIcon, UsersIcon } from "lucide-react";
import type { RowSelectionState } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { toneOf } from "@/lib/neon";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BulkActions } from "@/components/crm/bulk-actions";
import { CompanyPicker, type CompanyOption } from "@/components/crm/company-picker";
import { ContactSheet } from "@/components/crm/contact-sheet";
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
import { CONTACT_SOURCES } from "@/lib/crm-constants";
import type { ContactFilters } from "@/lib/crm-filters";
import { assignContacts, deleteContacts, tagContacts } from "@/server/contact-actions";
import type { ContactRow } from "@/server/contacts";

type Props = {
  slug: string;
  locale: string;
  rows: ContactRow[];
  total: number;
  filters: ContactFilters;
  filtered: boolean;
  hasAny: boolean;
  members: MemberOption[];
  tags: string[];
  companyFilter: CompanyOption | null;
  currentUserId: string;
  canDelete: boolean;
  importMode: ImportMode;
};

const ALL = "__all__";

export function ContactsView(props: Props) {
  const { slug, locale, rows, total, filters, filtered, hasAny, members, tags, companyFilter, currentUserId, canDelete, importMode } = props;
  const t = useTranslations("app.contacts");
  const tFields = useTranslations("app.contacts.fields");
  const tSources = useTranslations("app.contacts.sources");
  const tTable = useTranslations("app.table");
  const { searchParams, setQuery, pending } = useListQuery();
  const [creating, setCreating] = useState(false);
  const [selection, setSelection] = useState<RowSelectionState>({});
  const [selectionKey, setSelectionKey] = useState(searchParams.toString());

  // A new page or filter starts with an empty selection.
  if (selectionKey !== searchParams.toString()) {
    setSelectionKey(searchParams.toString());
    setSelection({});
  }

  const selectedIds = Object.keys(selection).filter((id) => selection[id]);
  const sort = useMemo<SortState>(() => ({ sort: filters.sort, dir: filters.dir }), [filters.sort, filters.dir]);
  const onSort = useCallback((next: SortState) => setQuery({ sort: next.sort, dir: next.dir }), [setQuery]);

  const columns = useMemo<TableColumn<ContactRow>[]>(
    () => [
      {
        id: "name",
        header: tFields("name"),
        sortKey: "name",
        required: true,
        className: "min-w-44",
        cell: (row) => (
          <Link href={`/app/${slug}/contacts/${row.id}`} className="font-medium hover:underline">
            {[row.firstName, row.lastName].filter(Boolean).join(" ")}
          </Link>
        ),
      },
      { id: "email", header: tFields("email"), sortKey: "email", cell: (row) => row.email ?? <Empty /> },
      { id: "phone", header: tFields("phone"), cell: (row) => row.phone ?? <Empty />, className: "whitespace-nowrap" },
      {
        id: "company",
        header: tFields("company"),
        sortKey: "company",
        cell: (row) =>
          row.companyId && row.companyName ? (
            <Link href={`/app/${slug}/companies/${row.companyId}`} className="hover:underline">
              {row.companyName}
            </Link>
          ) : (
            <Empty />
          ),
      },
      { id: "position", header: tFields("position"), hiddenByDefault: true, cell: (row) => row.position ?? <Empty /> },
      { id: "source", header: tFields("source"), cell: (row) => (row.source ? tSources(row.source) : <Empty />) },
      {
        id: "tags",
        header: tFields("tags"),
        cell: (row) =>
          row.tags.length ? (
            <div className="flex max-w-56 flex-wrap gap-1">
              {row.tags.map((tag) => (
                <Badge key={tag} variant={toneOf(tag) as "violet" | "lime" | "pink"}>
                  {tag}
                </Badge>
              ))}
            </div>
          ) : (
            <Empty />
          ),
      },
      { id: "owner", header: tFields("owner"), sortKey: "owner", cell: (row) => row.ownerName ?? <Empty /> },
      {
        id: "createdAt",
        header: tFields("createdAt"),
        sortKey: "createdAt",
        className: "whitespace-nowrap",
        cell: (row) => <LocalDate value={row.createdAt} />,
      },
    ],
    [slug, tFields, tSources],
  );

  const exportHref = `/${locale}/app/${slug}/contacts/export${searchParams.size ? `?${searchParams.toString()}` : ""}`;

  if (!hasAny) {
    return (
      <>
        <EmptyState
          icon={UsersIcon}
          title={t("empty.title")}
          text={t("empty.text")}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => setCreating(true)}>
                <PlusIcon aria-hidden />
                {t("new")}
              </Button>
              <ImportButton slug={slug} entity="contacts" mode={importMode} />
            </div>
          }
        />
        <ContactSheet slug={slug} open={creating} onOpenChange={setCreating} members={members} currentUserId={currentUserId} />
      </>
    );
  }

  return (
    <div className="grid gap-4 p-4 sm:p-6 md:px-7">
      <DataTable
        rows={rows}
        columns={columns}
        storageKey={`closewise:columns:${slug}:contacts`}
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
                <ImportButton slug={slug} entity="contacts" mode={importMode} />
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
              <Select value={filters.source ?? ALL} onValueChange={(value) => setQuery({ source: value === ALL ? null : value })}>
                <SelectTrigger className="w-full sm:w-40" aria-label={tFields("source")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>{t("anySource")}</SelectItem>
                  {CONTACT_SOURCES.map((source) => (
                    <SelectItem key={source} value={source}>
                      {tSources(source)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={filters.tag ?? ALL} onValueChange={(value) => setQuery({ tag: value === ALL ? null : value })}>
                <SelectTrigger className="w-full sm:w-36" aria-label={tFields("tags")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>{t("anyTag")}</SelectItem>
                  {[...new Set([...tags, ...(filters.tag ? [filters.tag] : [])])].map((tag) => (
                    <SelectItem key={tag} value={tag}>
                      {tag}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="w-full sm:w-48">
                <CompanyPicker
                  slug={slug}
                  value={companyFilter}
                  onChange={(company) => setQuery({ company: company?.id ?? null })}
                  emptyLabel={t("anyCompany")}
                  aria-label={tFields("company")}
                />
              </div>
              <CreatedRange from={filters.from} to={filters.to} onChange={(range) => setQuery(range)} />
              {filtered ? (
                <ResetFiltersButton
                  onClick={() => setQuery({ q: null, owner: null, source: null, tag: null, company: null, from: null, to: null })}
                />
              ) : null}
            </div>
            <BulkActions
              selectedIds={selectedIds}
              onClear={() => setSelection({})}
              members={members}
              currentUserId={currentUserId}
              onAssign={(ownerId) => assignContacts(slug, { ids: selectedIds, ownerId })}
              onTag={(tag) => tagContacts(slug, { ids: selectedIds, tag })}
              onDelete={canDelete ? () => deleteContacts(slug, selectedIds) : undefined}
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
      <ContactSheet slug={slug} open={creating} onOpenChange={setCreating} members={members} currentUserId={currentUserId} />
    </div>
  );
}

function Empty() {
  const t = useTranslations("app.table");
  return <span className="text-muted-foreground">{t("noValue")}</span>;
}
