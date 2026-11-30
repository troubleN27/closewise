"use client";

import { useMemo, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  columnVisibilityFeature,
  rowSelectionFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type RowSelectionState,
  type Updater,
} from "@tanstack/react-table";
import { ArrowDownIcon, ArrowUpIcon, ArrowUpDownIcon } from "lucide-react";
import { cn } from "cn";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useStoredVisibility } from "@/components/crm/use-stored-visibility";

const features = tableFeatures({ columnVisibilityFeature, rowSelectionFeature });

export type TableColumn<T> = {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** URL `sort` value; omit for unsortable columns. */
  sortKey?: string;
  /** Always shown (e.g. the name column). */
  required?: boolean;
  /** Hidden until the user turns it on in "Columns". */
  hiddenByDefault?: boolean;
  className?: string;
};

export type SortState = { sort: string; dir: "asc" | "desc" };

type Props<T extends { id: string }> = {
  rows: T[];
  columns: TableColumn<T>[];
  /** localStorage key for the column choice. */
  storageKey: string;
  sort: SortState;
  onSort: (sort: SortState) => void;
  selection: RowSelectionState;
  onSelectionChange: (selection: RowSelectionState) => void;
  /** Renders the toolbar above the table; receives the column visibility API for the "Columns" menu. */
  renderToolbar?: (api: ColumnsApi) => ReactNode;
  busy?: boolean;
};

export type ColumnsApi = {
  columns: { id: string; header: string; visible: boolean; required: boolean }[];
  toggle: (id: string, visible: boolean) => void;
};

function apply<T>(updater: Updater<T>, current: T): T {
  return typeof updater === "function" ? (updater as (old: T) => T)(current) : updater;
}

/** Server-paginated CRM table: selection, column visibility and URL-driven sorting. */
export function DataTable<T extends { id: string }>({
  rows,
  columns,
  storageKey,
  sort,
  onSort,
  selection,
  onSelectionChange,
  renderToolbar,
  busy,
}: Props<T>) {
  const t = useTranslations("app.table");
  const defaults = useMemo(
    () => Object.fromEntries(columns.map((column) => [column.id, !column.hiddenByDefault])),
    [columns],
  );
  const [visibility, setVisibility] = useStoredVisibility(storageKey, defaults);

  const columnDefs = useMemo<ColumnDef<typeof features, T>[]>(
    () => [
      {
        id: "select",
        enableHiding: false,
        header: ({ table }) => (
          <Checkbox
            checked={table.getIsAllRowsSelected() ? true : table.getIsSomeRowsSelected() ? "indeterminate" : false}
            onCheckedChange={(value) => table.toggleAllRowsSelected(Boolean(value))}
            aria-label={t("selectAll")}
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(Boolean(value))}
            aria-label={t("selectRow")}
          />
        ),
      },
      ...columns.map(
        (column): ColumnDef<typeof features, T> => ({
          id: column.id,
          enableHiding: !column.required,
          header: () => <SortHeader column={column} sort={sort} onSort={onSort} />,
          cell: ({ row }) => column.cell(row.original),
        }),
      ),
    ],
    [columns, onSort, sort, t],
  );

  const table = useTable({
    features,
    columns: columnDefs,
    data: rows,
    getRowId: (row) => row.id,
    state: { columnVisibility: visibility, rowSelection: selection },
    onColumnVisibilityChange: (updater) => setVisibility(apply(updater, visibility)),
    onRowSelectionChange: (updater) => onSelectionChange(apply(updater, selection)),
  });

  const columnsApi: ColumnsApi = {
    columns: columns.map((column) => ({
      id: column.id,
      header: column.header,
      visible: column.required || visibility[column.id] !== false,
      required: Boolean(column.required),
    })),
    toggle: (id, visible) => setVisibility({ ...visibility, [id]: visible }),
  };
  const classNames = new Map(columns.map((column) => [column.id, column.className]));

  return (
    <>
      {renderToolbar?.(columnsApi)}
      <div className={cn("overflow-x-auto rounded-2xl bg-card px-1.5 ring-1 ring-white/[0.07] transition-opacity", busy && "opacity-60")} aria-busy={busy}>
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    className={cn(header.column.id === "select" && "w-10", classNames.get(header.column.id))}
                  >
                    {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((row) => (
              <TableRow key={row.id} data-state={row.getIsSelected() ? "selected" : undefined}>
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id} className={classNames.get(cell.column.id)}>
                    <table.FlexRender cell={cell} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}

function SortHeader<T>({
  column,
  sort,
  onSort,
}: {
  column: TableColumn<T>;
  sort: SortState;
  onSort: (sort: SortState) => void;
}) {
  const t = useTranslations("app.table");
  if (!column.sortKey) return <span>{column.header}</span>;
  const active = sort.sort === column.sortKey;
  const Icon = !active ? ArrowUpDownIcon : sort.dir === "asc" ? ArrowUpIcon : ArrowDownIcon;
  const nextDir = active && sort.dir === "asc" ? "desc" : "asc";
  return (
    <button
      type="button"
      className="-mx-1 inline-flex items-center gap-1 rounded px-1 tracking-[inherit] uppercase hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      onClick={() => onSort({ sort: column.sortKey!, dir: nextDir })}
      aria-label={t("sortBy", { column: column.header })}
      aria-pressed={active}
    >
      {column.header}
      <Icon className={cn("size-3.5", !active && "opacity-40")} aria-hidden />
    </button>
  );
}
