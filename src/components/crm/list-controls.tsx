"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeftIcon, ChevronRightIcon, Columns3Icon, DownloadIcon, SearchIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { PAGE_SIZE } from "@/lib/crm-constants";
import type { ColumnsApi } from "@/components/crm/data-table";

/** Search box that updates the URL 300 ms after typing stops. */
export function SearchInput({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** Accessible name; defaults to "Search". */
  label?: string;
}) {
  const t = useTranslations("app.table");
  const [text, setText] = useState(value);
  const onChangeRef = useRef(onChange);
  const lastSent = useRef(value);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (text.trim() === lastSent.current.trim()) return;
    const timer = setTimeout(() => {
      lastSent.current = text;
      onChangeRef.current(text.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [text]);

  return (
    <div className="relative w-full sm:w-64">
      <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={placeholder}
        aria-label={label ?? t("search")}
        className="rounded-full pl-10"
      />
    </div>
  );
}

export function ColumnsMenu({ api }: { api: ColumnsApi }) {
  const t = useTranslations("app.table");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">
          <Columns3Icon aria-hidden />
          <span className="hidden sm:inline">{t("columns")}</span>
          <span className="sr-only sm:hidden">{t("columns")}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel>{t("columns")}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {api.columns
          .filter((column) => !column.required)
          .map((column) => (
            <DropdownMenuCheckboxItem
              key={column.id}
              checked={column.visible}
              onCheckedChange={(checked) => api.toggle(column.id, Boolean(checked))}
              onSelect={(event) => event.preventDefault()}
            >
              {column.header}
            </DropdownMenuCheckboxItem>
          ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ExportButton({ href }: { href: string }) {
  const t = useTranslations("app.table");
  return (
    <Button variant="outline" asChild>
      {/* A plain link: the route handler streams a file download. */}
      <a href={href} download>
        <DownloadIcon aria-hidden />
        <span className="hidden sm:inline">{t("export")}</span>
        <span className="sr-only sm:hidden">{t("export")}</span>
      </a>
    </Button>
  );
}

export function ResetFiltersButton({ onClick }: { onClick: () => void }) {
  const t = useTranslations("app.table");
  return (
    <Button variant="ghost" onClick={onClick}>
      <XIcon aria-hidden />
      {t("reset")}
    </Button>
  );
}

export function ListPagination({
  page,
  total,
  onPage,
}: {
  page: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const t = useTranslations("app.table");
  if (total === 0) return null;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const from = (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);
  return (
    <nav aria-label={t("pagination")} className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
      <span>{t("range", { from, to, total })}</span>
      {pages > 1 ? (
        <div className="flex gap-1">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
            <ChevronLeftIcon aria-hidden />
            <span className="hidden sm:inline">{t("prev")}</span>
            <span className="sr-only sm:hidden">{t("prev")}</span>
          </Button>
          <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
            <span className="hidden sm:inline">{t("next")}</span>
            <span className="sr-only sm:hidden">{t("next")}</span>
            <ChevronRightIcon aria-hidden />
          </Button>
        </div>
      ) : null}
    </nav>
  );
}

/** Date range filter on creation date (native date inputs: keyboard and mobile friendly). */
export function CreatedRange({
  from,
  to,
  onChange,
}: {
  from?: string;
  to?: string;
  onChange: (range: { from: string | null; to: string | null }) => void;
}) {
  const t = useTranslations("app.table");
  return (
    <div className="flex items-center gap-1.5">
      <Input
        type="date"
        value={from ?? ""}
        max={to}
        onChange={(event) => onChange({ from: event.target.value || null, to: to ?? null })}
        aria-label={t("createdFrom")}
        title={t("createdFrom")}
        className="w-[9.5rem]"
      />
      <span className="text-sm text-muted-foreground">{t("createdTo")}</span>
      <Input
        type="date"
        value={to ?? ""}
        min={from}
        onChange={(event) => onChange({ from: from ?? null, to: event.target.value || null })}
        aria-label={t("createdToLabel")}
        title={t("createdToLabel")}
        className="w-[9.5rem]"
      />
    </div>
  );
}
