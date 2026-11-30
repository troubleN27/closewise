"use client";

import { useCallback } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useFormatter, useTranslations } from "next-intl";
import { AlertCircleIcon, CalendarIcon, GripVerticalIcon, MoreHorizontalIcon } from "lucide-react";
import { cn } from "cn";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Link } from "@/i18n/navigation";
import { initials } from "@/lib/initials";
import type { BoardDeal } from "@/server/deals";

type Stage = { id: string; name: string };

type CardProps = {
  deal: BoardDeal;
  slug: string;
  stages: Stage[];
  onMoveTo: (stageId: string) => void;
};

/** Formats a calendar date ("2026-12-01") without shifting it by the time zone. */
export function useDateOnly() {
  const format = useFormatter();
  return useCallback(
    (value: string) => format.dateTime(new Date(`${value}T00:00:00Z`), { dateStyle: "medium", timeZone: "UTC" }),
    [format],
  );
}

export function useMoney() {
  const format = useFormatter();
  return useCallback(
    (amount: number, currency: string) => format.number(amount, { style: "currency", currency, maximumFractionDigits: 0 }),
    [format],
  );
}

/** Draggable kanban card (PRD §8.3). Mouse and touch drag the whole card; the grip handle is the keyboard handle. */
export function SortableDealCard({ deal, slug, stages, onMoveTo }: CardProps) {
  const t = useTranslations("app.deals.board");
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: deal.id,
    data: { type: "deal" },
  });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      onMouseDown={listeners?.onMouseDown as React.MouseEventHandler | undefined}
      onTouchStart={listeners?.onTouchStart as React.TouchEventHandler | undefined}
      className={cn("touch-manipulation", isDragging && "opacity-40")}
    >
      <DealCardBody
        deal={deal}
        slug={slug}
        handle={
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            onKeyDown={listeners?.onKeyDown as React.KeyboardEventHandler | undefined}
            aria-label={t("dragHandle", { title: deal.title })}
            className="-ml-1 flex size-6 shrink-0 cursor-grab items-center justify-center rounded-md text-muted-foreground/60 transition-colors hover:bg-white/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <GripVerticalIcon className="size-4" aria-hidden />
          </button>
        }
        menu={
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="-mr-1 size-6"
                aria-label={t("cardMenu", { title: deal.title })}
                onMouseDown={(event) => event.stopPropagation()}
                onTouchStart={(event) => event.stopPropagation()}
              >
                <MoreHorizontalIcon aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem asChild>
                <Link href={`/app/${slug}/deals/${deal.id}`}>{t("open")}</Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>{t("moveTo")}</DropdownMenuLabel>
              {stages
                .filter((stage) => stage.id !== deal.stageId)
                .map((stage) => (
                  <DropdownMenuItem key={stage.id} onSelect={() => onMoveTo(stage.id)}>
                    {stage.name}
                  </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />
    </li>
  );
}

export function DealCardBody({
  deal,
  slug,
  handle,
  menu,
  overlay,
}: {
  deal: BoardDeal;
  slug: string;
  handle?: React.ReactNode;
  menu?: React.ReactNode;
  overlay?: boolean;
}) {
  const t = useTranslations("app.deals.board");
  const money = useMoney();
  const dateOnly = useDateOnly();
  const client = deal.contactName || deal.companyName;

  return (
    <article
      className={cn(
        "grid gap-2 rounded-xl bg-surface-2 p-3 text-sm ring-1 ring-white/[0.06] transition-[box-shadow,background-color] duration-200 hover:bg-surface-3 hover:ring-white/[0.12]",
        overlay &&
          // No rotate/scale here: dnd-kit measures this node for keyboard moves.
          "cursor-grabbing bg-surface-3 shadow-[0_24px_50px_-18px_rgb(0_0_0/90%),0_0_0_1px_rgb(0_201_255/45%),0_0_30px_-8px_rgb(0_201_255/45%)]",
      )}
    >
      <div className="flex items-start gap-1">
        {handle ?? <GripVerticalIcon className="-ml-1 size-6 shrink-0 p-1 text-muted-foreground" aria-hidden />}
        <Link
          href={`/app/${slug}/deals/${deal.id}`}
          className="min-w-0 flex-1 leading-6 font-medium break-words decoration-white/30 underline-offset-4 hover:underline"
          draggable={false}
        >
          {deal.title}
        </Link>
        {menu}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 pl-5">
        <span className="text-[0.9375rem] font-bold tracking-[-0.01em] tabular-nums">{money(deal.amount, deal.currency)}</span>
        {deal.overdue ? (
          <span className="inline-flex h-5 shrink-0 items-center gap-1 rounded-full border border-destructive/25 bg-destructive/10 px-2 text-[0.6875rem] font-medium whitespace-nowrap text-destructive">
            <AlertCircleIcon className="size-3" aria-hidden />
            {t("overdueTask")}
          </span>
        ) : null}
      </div>
      {client || deal.expectedCloseDate || deal.ownerName ? (
        <div className="flex items-center gap-2 border-t border-white/[0.05] pt-2 pl-5 text-xs text-muted-foreground">
          <span className="min-w-0 flex-1 truncate">{client}</span>
          {deal.expectedCloseDate ? (
            <span className="inline-flex shrink-0 items-center gap-1">
              <CalendarIcon className="size-3" aria-hidden />
              <span className="sr-only">{t("closeDate")}</span>
              {dateOnly(deal.expectedCloseDate)}
            </span>
          ) : null}
          {deal.ownerName ? (
            <Avatar className="size-5 shrink-0" title={deal.ownerName}>
              {deal.ownerImage ? <AvatarImage src={deal.ownerImage} alt="" /> : null}
              <AvatarFallback className="text-[0.6rem]">{initials(deal.ownerName)}</AvatarFallback>
              <span className="sr-only">{deal.ownerName}</span>
            </Avatar>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
