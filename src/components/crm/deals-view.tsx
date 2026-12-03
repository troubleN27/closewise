"use client";

import { useCallback, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { KanbanSquareIcon, ListIcon, PlusIcon } from "lucide-react";
import type { RowSelectionState } from "@tanstack/react-table";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BulkActions } from "@/components/crm/bulk-actions";
import { DataTable, type SortState, type TableColumn } from "@/components/crm/data-table";
import { DealSheet } from "@/components/crm/deal-sheet";
import { ColumnsMenu, ExportButton, ListPagination, ResetFiltersButton, SearchInput } from "@/components/crm/list-controls";
import { LocalDate } from "@/components/crm/local-date";
import { OwnerSelect, type MemberOption } from "@/components/crm/owner-select";
import { useListQuery } from "@/components/crm/use-list-query";
import { useDateOnly, useMoney } from "@/components/kanban/deal-card";
import { KanbanBoard } from "@/components/kanban/kanban-board";
import { Link, useRouter } from "@/i18n/navigation";
import { DEAL_STATUS_FILTERS, type DealFilters } from "@/lib/crm-filters";
import { assignDeals, deleteDeals } from "@/server/deal-actions";
import type { BoardDeal, DealRow } from "@/server/deals";
import type { PipelineWithStages } from "@/server/pipelines";

type Props = {
  slug: string;
  locale: string;
  currency: string;
  pipelines: PipelineWithStages[];
  pipeline: PipelineWithStages;
  filters: DealFilters;
  filtered: boolean;
  members: MemberOption[];
  currentUserId: string;
  canDelete: boolean;
  board?: { deals: BoardDeal[]; truncated: boolean };
  list?: { rows: DealRow[]; total: number };
};

const ALL = "__all__";

/** Deals page: pipeline picker, board / list switch and filters in the URL (SPEC §6.1, §6.3). */
export function DealsView(props: Props) {
  const { slug, locale, currency, pipelines, pipeline, filters, filtered, members, currentUserId, canDelete, board, list } = props;
  const t = useTranslations("app.deals");
  const tFields = useTranslations("app.deals.fields");
  const tTable = useTranslations("app.table");
  const { searchParams, setQuery, pending } = useListQuery();
  const router = useRouter();
  const [creating, setCreating] = useState(false);

  const reset = () =>
    setQuery({ q: null, owner: null, stage: null, status: null, amountMin: null, amountMax: null, closeFrom: null, closeTo: null });

  return (
    <div className="grid min-w-0 gap-3 py-4 sm:py-6">
      <div className="flex flex-wrap items-center gap-2 px-4 sm:px-6 md:px-7">
        <Select
          value={pipeline.id}
          onValueChange={(value) => setQuery({ pipeline: value, stage: null })}
        >
          <SelectTrigger className="w-full sm:w-52" aria-label={tFields("pipeline")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {pipelines.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="inline-flex rounded-full bg-surface-2 p-1 ring-1 ring-white/[0.07]" role="group" aria-label={t("viewLabel")}>
          {(["board", "list"] as const).map((view) => {
            const Icon = view === "board" ? KanbanSquareIcon : ListIcon;
            const active = filters.view === view;
            return (
              <Button
                key={view}
                variant={active ? "secondary" : "ghost"}
                size="sm"
                className="h-7 rounded-full"
                aria-pressed={active}
                onClick={() => setQuery({ view: view === "list" ? "list" : null, page: null })}
              >
                <Icon aria-hidden />
                {t(`views.${view}`)}
              </Button>
            );
          })}
        </div>
        <div className="ml-auto flex gap-2">
          {filters.view === "list" ? (
            <ExportButton href={`/${locale}/app/${slug}/deals/export${searchParams.size ? `?${searchParams.toString()}` : `?pipeline=${pipeline.id}`}`} />
          ) : null}
          <Button onClick={() => setCreating(true)}>
            <PlusIcon aria-hidden />
            <span className="hidden sm:inline">{t("new")}</span>
            <span className="sr-only sm:hidden">{t("new")}</span>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 px-4 sm:px-6 md:px-7" role="group" aria-label={tTable("filters")}>
        <SearchInput value={filters.q ?? ""} onChange={(q) => setQuery({ q })} placeholder={t("searchPlaceholder")} />
        <OwnerSelect
          members={members}
          currentUserId={currentUserId}
          value={filters.owner ?? null}
          onChange={(owner) => setQuery({ owner })}
          emptyLabel={tTable("anyOwner")}
          className="w-full sm:w-44"
          aria-label={tFields("owner")}
        />
        {filters.view === "list" ? <ListFilters filters={filters} pipeline={pipeline} setQuery={setQuery} /> : null}
        {filtered ? <ResetFiltersButton onClick={reset} /> : null}
      </div>

      <div className={cn("min-w-0 transition-opacity", pending && "opacity-60")} aria-busy={pending}>
        {board ? (
          <>
            {board.truncated ? <p className="px-4 pb-2 text-xs text-muted-foreground sm:px-6">{t("board.truncated")}</p> : null}
            <KanbanBoard slug={slug} currency={currency} stages={pipeline.stages} deals={board.deals} />
          </>
        ) : null}
        {list ? (
          <DealsTable
            slug={slug}
            rows={list.rows}
            total={list.total}
            filters={filters}
            members={members}
            currentUserId={currentUserId}
            canDelete={canDelete}
          />
        ) : null}
      </div>

      <DealSheet
        slug={slug}
        open={creating}
        onOpenChange={setCreating}
        pipelines={pipelines}
        members={members}
        currentUserId={currentUserId}
        currency={currency}
        defaults={{ pipelineId: pipeline.id }}
        onCreated={() => router.refresh()}
      />
    </div>
  );
}

function ListFilters({
  filters,
  pipeline,
  setQuery,
}: {
  filters: DealFilters;
  pipeline: PipelineWithStages;
  setQuery: (changes: Record<string, string | null | undefined>) => void;
}) {
  const t = useTranslations("app.deals");
  const tFields = useTranslations("app.deals.fields");
  return (
    <>
      <Select value={filters.stage ?? ALL} onValueChange={(value) => setQuery({ stage: value === ALL ? null : value })}>
        <SelectTrigger className="w-full sm:w-44" aria-label={tFields("stage")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>{t("anyStage")}</SelectItem>
          {pipeline.stages.map((stage) => (
            <SelectItem key={stage.id} value={stage.id}>
              {stage.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={filters.status ?? "open"} onValueChange={(value) => setQuery({ status: value === "open" ? null : value })}>
        <SelectTrigger className="w-full sm:w-40" aria-label={tFields("status")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {DEAL_STATUS_FILTERS.map((status) => (
            <SelectItem key={status} value={status}>
              {t(`statusFilter.${status}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="flex items-center gap-1.5">
        <Input
          inputMode="decimal"
          defaultValue={filters.amountMin ?? ""}
          onBlur={(event) => setQuery({ amountMin: event.target.value.trim() || null })}
          onKeyDown={(event) => event.key === "Enter" && setQuery({ amountMin: event.currentTarget.value.trim() || null })}
          placeholder={t("amountFrom")}
          aria-label={t("amountFrom")}
          className="w-28"
        />
        <span className="text-sm text-muted-foreground">—</span>
        <Input
          inputMode="decimal"
          defaultValue={filters.amountMax ?? ""}
          onBlur={(event) => setQuery({ amountMax: event.target.value.trim() || null })}
          onKeyDown={(event) => event.key === "Enter" && setQuery({ amountMax: event.currentTarget.value.trim() || null })}
          placeholder={t("amountTo")}
          aria-label={t("amountTo")}
          className="w-28"
        />
      </div>
      <div className="flex items-center gap-1.5">
        <DatePicker
          value={filters.closeFrom ?? ""}
          max={filters.closeTo}
          onChange={(value) => setQuery({ closeFrom: value || null })}
          placeholder={t("closeFrom")}
          aria-label={t("closeFrom")}
          className="w-[10.5rem]"
        />
        <span className="text-sm text-muted-foreground">—</span>
        <DatePicker
          value={filters.closeTo ?? ""}
          min={filters.closeFrom}
          onChange={(value) => setQuery({ closeTo: value || null })}
          placeholder={t("closeTo")}
          aria-label={t("closeTo")}
          className="w-[10.5rem]"
        />
      </div>
    </>
  );
}

export function DealStatusBadge({ status }: { status: string }) {
  const t = useTranslations("app.card.dealStatus");
  return (
    <Badge
      variant={status === "lost" ? "destructive" : status === "won" ? "success" : "default"}
    >
      {t(status as "open" | "won" | "lost")}
    </Badge>
  );
}

function DealsTable({
  slug,
  rows,
  total,
  filters,
  members,
  currentUserId,
  canDelete,
}: {
  slug: string;
  rows: DealRow[];
  total: number;
  filters: DealFilters;
  members: MemberOption[];
  currentUserId: string;
  canDelete: boolean;
}) {
  const t = useTranslations("app.deals");
  const tFields = useTranslations("app.deals.fields");
  const tTable = useTranslations("app.table");
  const money = useMoney();
  const dateOnly = useDateOnly();
  const { searchParams, setQuery, pending } = useListQuery();
  const [selection, setSelection] = useState<RowSelectionState>({});
  const [selectionKey, setSelectionKey] = useState(searchParams.toString());
  if (selectionKey !== searchParams.toString()) {
    setSelectionKey(searchParams.toString());
    setSelection({});
  }
  const selectedIds = Object.keys(selection).filter((id) => selection[id]);
  const sort = useMemo<SortState>(() => ({ sort: filters.sort, dir: filters.dir }), [filters.sort, filters.dir]);
  const onSort = useCallback((next: SortState) => setQuery({ sort: next.sort, dir: next.dir }), [setQuery]);

  const columns = useMemo<TableColumn<DealRow>[]>(
    () => [
      {
        id: "title",
        header: tFields("title"),
        sortKey: "title",
        required: true,
        className: "min-w-48",
        cell: (row) => (
          <Link href={`/app/${slug}/deals/${row.id}`} className="font-medium hover:underline">
            {row.title}
          </Link>
        ),
      },
      {
        id: "amount",
        header: tFields("amount"),
        sortKey: "amount",
        className: "whitespace-nowrap text-right tabular-nums",
        cell: (row) => money(Number(row.amount), row.currency),
      },
      { id: "stage", header: tFields("stage"), sortKey: "stage", cell: (row) => row.stageName ?? <Empty /> },
      { id: "status", header: tFields("status"), cell: (row) => <DealStatusBadge status={row.status} /> },
      {
        id: "contact",
        header: tFields("contact"),
        cell: (row) =>
          row.contactId && row.contactName ? (
            <Link href={`/app/${slug}/contacts/${row.contactId}`} className="hover:underline">
              {row.contactName}
            </Link>
          ) : (
            <Empty />
          ),
      },
      {
        id: "company",
        header: tFields("company"),
        cell: (row) =>
          row.companyId && row.companyName ? (
            <Link href={`/app/${slug}/companies/${row.companyId}`} className="hover:underline">
              {row.companyName}
            </Link>
          ) : (
            <Empty />
          ),
      },
      { id: "owner", header: tFields("owner"), sortKey: "owner", cell: (row) => row.ownerName ?? <Empty /> },
      {
        id: "closeDate",
        header: tFields("expectedCloseDate"),
        sortKey: "closeDate",
        className: "whitespace-nowrap",
        cell: (row) => (row.expectedCloseDate ? dateOnly(row.expectedCloseDate) : <Empty />),
      },
      {
        id: "createdAt",
        header: tFields("createdAt"),
        sortKey: "createdAt",
        hiddenByDefault: true,
        className: "whitespace-nowrap",
        cell: (row) => <LocalDate value={row.createdAt} />,
      },
    ],
    [slug, tFields, money, dateOnly],
  );

  return (
    <div className="grid gap-3 px-4 sm:px-6 md:px-7">
      <DataTable
        rows={rows}
        columns={columns}
        storageKey={`closewise:columns:${slug}:deals`}
        sort={sort}
        onSort={onSort}
        selection={selection}
        onSelectionChange={setSelection}
        busy={pending}
        renderToolbar={(api) => (
          <>
            <div className="flex justify-end">
              <ColumnsMenu api={api} />
            </div>
            <BulkActions
              selectedIds={selectedIds}
              onClear={() => setSelection({})}
              members={members}
              currentUserId={currentUserId}
              onAssign={(ownerId) => assignDeals(slug, { ids: selectedIds, ownerId })}
              onDelete={canDelete ? () => deleteDeals(slug, selectedIds) : undefined}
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
    </div>
  );
}

function Empty() {
  const t = useTranslations("app.table");
  return <span className="text-muted-foreground">{t("noValue")}</span>;
}
