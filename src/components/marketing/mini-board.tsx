"use client";

import { useId, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import { useFormatter, useTranslations } from "next-intl";
import { CheckIcon, GripVerticalIcon, RotateCcwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Deal = { id: string; title: string; client: string; amount: number; column: number };

/** Lemon, Electric, Orange, then "Won" on the brand gradient (SPEC §10). */
const COLUMN_LINE = ["tone-fill-lemon", "tone-fill-electric", "tone-fill-orange", "brand-fill"];
const WON = 3;

/** Arrow keys jump the dragged card to the neighbouring column instead of nudging it a few pixels. */
const jumpBetweenColumns: KeyboardCoordinateGetter = (event, { context }) => {
  const { active, collisionRect, droppableRects, droppableContainers } = context;
  if (!active || !collisionRect) return undefined;
  if (event.code !== "ArrowRight" && event.code !== "ArrowLeft") return undefined;
  event.preventDefault();
  const columns = droppableContainers
    .getEnabled()
    .map((container) => ({ id: container.id, rect: droppableRects.get(container.id) }))
    .filter((column): column is { id: typeof column.id; rect: NonNullable<typeof column.rect> } => Boolean(column.rect))
    .sort((a, b) => a.rect.left - b.rect.left);
  const centre = collisionRect.left + collisionRect.width / 2;
  const current = columns.findIndex((column) => centre >= column.rect.left && centre <= column.rect.left + column.rect.width);
  const target = columns[(current === -1 ? 0 : current) + (event.code === "ArrowRight" ? 1 : -1)];
  if (!target) return undefined;
  return { x: target.rect.left + (target.rect.width - collisionRect.width) / 2, y: target.rect.top + 56 };
};

/**
 * A playable miniature of the Closewise board on the home page: drag a deal between stages
 * (mouse, touch or keyboard) and watch the totals change. Made-up data, nothing is saved.
 */
export function MiniBoard() {
  const t = useTranslations("marketing.try");
  const format = useFormatter();
  const initial = t.raw("deals") as Deal[];
  const columns = t.raw("columns") as string[];
  const currency = t("currency");
  const [deals, setDeals] = useState(initial);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [celebrated, setCelebrated] = useState<string | null>(null);
  const dndId = useId();

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: jumpBetweenColumns }),
  );

  const money = (amount: number) => format.number(amount, { style: "currency", currency, maximumFractionDigits: 0 });
  const sum = (filter: (deal: Deal) => boolean) => deals.filter(filter).reduce((total, deal) => total + deal.amount, 0);
  const changed = deals.some((deal, index) => deal.column !== initial[index].column);
  const title = (id: string | number) => deals.find((deal) => deal.id === id)?.title ?? "";
  const stageName = (id: string | number | undefined) => (id === undefined ? "" : columns[Number(String(id).replace("col-", ""))] ?? "");

  function onDragEnd({ active, over }: DragEndEvent) {
    setActiveId(null);
    if (!over) return;
    const column = Number(String(over.id).replace("col-", ""));
    setDeals((current) => current.map((deal) => (deal.id === active.id ? { ...deal, column } : deal)));
    if (column === WON) setCelebrated(String(active.id));
  }

  const announcements: Announcements = {
    onDragStart: ({ active }) => t("announce.start", { title: title(active.id) }),
    onDragOver: ({ over }) => (over ? t("announce.over", { stage: stageName(over.id) }) : undefined),
    onDragEnd: ({ active, over }) => (over ? t("announce.end", { title: title(active.id), stage: stageName(over.id) }) : t("announce.cancel")),
    onDragCancel: () => t("announce.cancel"),
  };

  const activeDeal = deals.find((deal) => deal.id === activeId) ?? null;

  return (
    <div className="relative grid gap-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <span className="text-muted-foreground">
          {t("inWork")}{" "}
          <b className="font-bold text-foreground tabular-nums">{money(sum((deal) => deal.column !== WON))}</b>
        </span>
        <span className="text-muted-foreground">
          {t("wonTotal")}{" "}
          <b className="font-bold text-success tabular-nums">{money(sum((deal) => deal.column === WON))}</b>
        </span>
        {changed ? (
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto"
            onClick={() => {
              setDeals(initial);
              setCelebrated(null);
            }}
          >
            <RotateCcwIcon aria-hidden />
            {t("reset")}
          </Button>
        ) : null}
      </div>
      <DndContext
        id={dndId}
        sensors={sensors}
        onDragStart={({ active }) => setActiveId(String(active.id))}
        onDragEnd={onDragEnd}
        onDragCancel={() => setActiveId(null)}
        accessibility={{ announcements, screenReaderInstructions: { draggable: t("announce.instructions") } }}
      >
        <div role="group" aria-label={t("board")} className="-mx-1 grid snap-x auto-cols-[minmax(13.5rem,1fr)] grid-flow-col gap-3 overflow-x-auto px-1 pb-2 [scrollbar-width:thin] lg:auto-cols-[minmax(0,1fr)]">
          {columns.map((name, index) => (
            <Column
              key={name}
              index={index}
              name={name}
              lineClass={COLUMN_LINE[index]}
              count={t("count", { count: deals.filter((deal) => deal.column === index).length })}
              total={money(sum((deal) => deal.column === index))}
              won={index === WON}
            >
              {deals
                .filter((deal) => deal.column === index)
                .map((deal) => (
                  <DraggableDeal
                    key={deal.id}
                    deal={deal}
                    label={t("card", { title: deal.title, client: deal.client, amount: money(deal.amount) })}
                    amount={money(deal.amount)}
                    won={index === WON}
                    celebrate={celebrated === deal.id}
                    celebrateLabel={t("celebrate")}
                  />
                ))}
            </Column>
          ))}
        </div>
        <DragOverlay dropAnimation={{ duration: 260, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }}>
          {activeDeal ? <DealFace deal={activeDeal} amount={money(activeDeal.amount)} lifted /> : null}
        </DragOverlay>
      </DndContext>
      <p className="text-xs text-muted-foreground">{t("hint")}</p>
    </div>
  );
}

function Column({
  index,
  name,
  lineClass,
  count,
  total,
  won,
  children,
}: {
  index: number;
  name: string;
  lineClass: string;
  count: string;
  total: string;
  won: boolean;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `col-${index}` });
  return (
    <section
      ref={setNodeRef}
      aria-label={name}
      className={cn(
        "relative flex min-w-0 snap-start flex-col overflow-hidden rounded-2xl bg-surface/90 ring-1 ring-white/[0.07] transition-[box-shadow,background-color] duration-200",
        won && "bg-[color-mix(in_oklab,var(--success)_5%,var(--surface))]",
        isOver && "ring-2 ring-primary/60",
      )}
    >
      <span aria-hidden className={cn("h-1", lineClass)} />
      <header className="grid gap-0.5 px-3.5 pt-3 pb-2.5">
        <span className={cn("flex items-center gap-1.5 text-sm font-bold", won && "text-success")}>
          {won ? <CheckIcon className="size-4" aria-hidden /> : null}
          {name}
        </span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {total} · {count}
        </span>
      </header>
      <div className="grid min-h-36 content-start gap-2 px-2 pb-2.5">{children}</div>
    </section>
  );
}

function DraggableDeal({
  deal,
  label,
  amount,
  won,
  celebrate,
  celebrateLabel,
}: {
  deal: Deal;
  label: string;
  amount: string;
  won: boolean;
  celebrate: boolean;
  celebrateLabel: string;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: deal.id });
  return (
    <div className="relative">
      <button
        ref={setNodeRef}
        type="button"
        {...attributes}
        {...listeners}
        aria-label={label}
        className={cn(
          "block w-full touch-manipulation rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-ring",
          isDragging && "opacity-30",
        )}
      >
        <DealFace deal={deal} amount={amount} won={won} />
      </button>
      {celebrate ? (
        <span
          role="status"
          className="brand-fill pointer-events-none absolute -top-2 right-2 inline-flex animate-in items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.6875rem] font-bold text-black shadow-[0_0_24px_rgb(0_201_255/60%)] duration-500 zoom-in-50 fade-in-0"
        >
          <CheckIcon className="size-3" aria-hidden />
          {celebrateLabel}
        </span>
      ) : null}
    </div>
  );
}

function DealFace({ deal, amount, won = false, lifted = false }: { deal: Deal; amount: string; won?: boolean; lifted?: boolean }) {
  return (
    <span
      className={cn(
        "grid cursor-grab gap-1.5 rounded-xl bg-surface-2 p-3 ring-1 ring-white/[0.07] transition-[box-shadow,background-color] duration-200 hover:bg-surface-3 hover:ring-white/[0.14]",
        won && "ring-success/30",
        lifted && "cursor-grabbing bg-surface-3 shadow-[0_24px_50px_-18px_rgb(0_0_0/90%),0_0_0_1px_rgb(0_201_255/50%),0_0_30px_-8px_rgb(0_201_255/50%)]",
      )}
    >
      <span className="flex items-start gap-1.5">
        <GripVerticalIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground/60" aria-hidden />
        <span className="text-[0.8125rem] leading-snug font-medium">{deal.title}</span>
      </span>
      <span className="flex items-baseline justify-between gap-2 pl-5">
        <span className="text-sm font-bold tabular-nums">{amount}</span>
        <span className="truncate text-[0.6875rem] text-muted-foreground">{deal.client}</span>
      </span>
    </span>
  );
}
