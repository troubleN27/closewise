"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  closestCorners,
  DndContext,
  getFirstCollision,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { TONE_FILL, toneAt } from "@/lib/tones";
import { cn } from "cn";
import { DealCardBody, SortableDealCard, useMoney } from "@/components/kanban/deal-card";
import { useAuthErrorMessage } from "@/lib/auth-errors";
import { moveDeal } from "@/server/deal-actions";
import type { BoardDeal } from "@/server/deals";

type Stage = { id: string; name: string; probability: number };
type Columns = Record<string, BoardDeal[]>;

type Props = {
  slug: string;
  /** Workspace currency: column totals are in it; other currencies are listed separately. */
  currency: string;
  stages: Stage[];
  deals: BoardDeal[];
};

function group(stages: Stage[], deals: BoardDeal[]): Columns {
  const columns: Columns = Object.fromEntries(stages.map((stage) => [stage.id, [] as BoardDeal[]]));
  for (const deal of deals) columns[deal.stageId]?.push(deal);
  return columns;
}

function neighbours(column: BoardDeal[], dealId: string) {
  const index = column.findIndex((deal) => deal.id === dealId);
  return { prevId: column[index - 1]?.id ?? null, nextId: column[index + 1]?.id ?? null };
}

/**
 * Kanban board of a pipeline (SPEC §6.3): drag between and inside columns with mouse, touch or
 * keyboard. The move is shown at once and saved in the background; a failure rolls it back.
 */
export function KanbanBoard({ slug, currency, stages, deals }: Props) {
  const t = useTranslations("app.deals.board");
  const errorMessage = useAuthErrorMessage();
  const [columns, setColumnsState] = useState(() => group(stages, deals));
  const columnsRef = useRef(columns);
  const [source, setSource] = useState({ stages, deals });
  const [activeId, setActiveId] = useState<string | null>(null);
  const snapshot = useRef<Columns | null>(null);

  function setColumns(next: Columns) {
    columnsRef.current = next;
    setColumnsState(next);
  }

  // Fresh server data (after a save or a filter change) replaces the local board, except mid-drag.
  if ((source.deals !== deals || source.stages !== stages) && !activeId) {
    setSource({ stages, deals });
    setColumnsState(group(stages, deals));
  }
  useEffect(() => {
    columnsRef.current = columns;
  }, [columns]);

  // A card moved to another column changes the layout, which can put the pointer "over" the
  // old column again and move it back — forever (React stops it with "Maximum update depth
  // exceeded"). Right after such a move the last target is kept until the next frame
  // (the approach of dnd-kit's MultipleContainers example).
  const lastOverId = useRef<UniqueIdentifier | null>(null);
  const movedAcross = useRef(false);
  const collisionDetection: CollisionDetection = useCallback((args) => {
    if (movedAcross.current && lastOverId.current != null) return [{ id: lastOverId.current }];
    const collisions = closestCorners(args);
    lastOverId.current = getFirstCollision(collisions, "id");
    return collisions;
  }, []);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      movedAcross.current = false;
    });
    return () => cancelAnimationFrame(frame);
  }, [columns]);

  // A stable id keeps dnd-kit's accessibility ids equal on the server and the client.
  const dndId = useId();
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const stageOf = (id: UniqueIdentifier): string | null => {
    const key = String(id);
    if (key in columnsRef.current) return key;
    return Object.keys(columnsRef.current).find((stageId) => columnsRef.current[stageId].some((d) => d.id === key)) ?? null;
  };
  const dealById = (id: UniqueIdentifier) =>
    Object.values(columnsRef.current)
      .flat()
      .find((deal) => deal.id === String(id));
  const stageName = (id: string | null) => stages.find((stage) => stage.id === id)?.name ?? "";

  async function save(dealId: string, stageId: string, before: Columns) {
    const column = columnsRef.current[stageId] ?? [];
    const result = await moveDeal(slug, { dealId, stageId, ...neighbours(column, dealId) });
    if (!result.ok) {
      setColumns(before);
      toast.error(errorMessage({ code: result.error }));
    }
  }

  function onDragStart({ active }: DragStartEvent) {
    snapshot.current = columnsRef.current;
    setActiveId(String(active.id));
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over) return;
    const from = stageOf(active.id);
    const to = stageOf(over.id);
    if (!from || !to || from === to) return;

    const current = columnsRef.current;
    const deal = current[from].find((d) => d.id === String(active.id));
    if (!deal) return;
    const target = current[to];
    let index = target.length;
    if (String(over.id) !== to) {
      const overIndex = target.findIndex((d) => d.id === String(over.id));
      const translated = active.rect.current.translated;
      const below = translated ? translated.top > over.rect.top + over.rect.height / 2 : false;
      index = overIndex >= 0 ? overIndex + (below ? 1 : 0) : target.length;
    }
    movedAcross.current = true;
    setColumns({
      ...current,
      [from]: current[from].filter((d) => d.id !== deal.id),
      [to]: [...target.slice(0, index), { ...deal, stageId: to }, ...target.slice(index)],
    });
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    setActiveId(null);
    const before = snapshot.current;
    snapshot.current = null;
    if (!before) return;
    if (!over) {
      setColumns(before);
      return;
    }
    const stageId = stageOf(active.id);
    if (!stageId) return;

    let next = columnsRef.current;
    const column = next[stageId];
    const oldIndex = column.findIndex((d) => d.id === String(active.id));
    const overIndex = String(over.id) === stageId ? column.length - 1 : column.findIndex((d) => d.id === String(over.id));
    if (oldIndex >= 0 && overIndex >= 0 && oldIndex !== overIndex) {
      next = { ...next, [stageId]: arrayMove(column, oldIndex, overIndex) };
      setColumns(next);
    }

    const dealId = String(active.id);
    const startStage = Object.keys(before).find((id) => before[id].some((d) => d.id === dealId));
    const unchanged =
      startStage === stageId && neighbours(before[stageId], dealId).prevId === neighbours(next[stageId], dealId).prevId;
    if (!unchanged) void save(dealId, stageId, before);
  }

  function onDragCancel() {
    setActiveId(null);
    if (snapshot.current) setColumns(snapshot.current);
    snapshot.current = null;
  }

  /** Menu "Move to stage" (phones and quick moves): to the end of the target column. */
  function moveTo(dealId: string, stageId: string) {
    const before = columnsRef.current;
    const from = stageOf(dealId);
    const deal = dealById(dealId);
    if (!from || !deal || from === stageId) return;
    setColumns({
      ...before,
      [from]: before[from].filter((d) => d.id !== dealId),
      [stageId]: [...before[stageId], { ...deal, stageId }],
    });
    void save(dealId, stageId, before);
    toast.success(t("moved", { title: deal.title, stage: stageName(stageId) }));
  }

  const position = (id: UniqueIdentifier) => {
    const stageId = stageOf(id);
    const column = stageId ? columnsRef.current[stageId] : [];
    return {
      stage: stageName(stageId),
      position: column.findIndex((d) => d.id === String(id)) + 1,
      total: column.length,
    };
  };
  const title = (id: UniqueIdentifier) => dealById(id)?.title ?? "";

  const announcements: Announcements = {
    onDragStart: ({ active }) => t("announce.start", { title: title(active.id), ...position(active.id) }),
    onDragOver: ({ active, over }) =>
      over ? t("announce.over", { title: title(active.id), ...position(active.id) }) : t("announce.outside", { title: title(active.id) }),
    onDragEnd: ({ active, over }) =>
      over ? t("announce.end", { title: title(active.id), ...position(active.id) }) : t("announce.cancel", { title: title(active.id) }),
    onDragCancel: ({ active }) => t("announce.cancel", { title: title(active.id) }),
  };

  const activeDeal = activeId ? Object.values(columns).flat().find((deal) => deal.id === activeId) : null;

  return (
    <DndContext
      id={dndId}
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={onDragCancel}
      accessibility={{ announcements, screenReaderInstructions: { draggable: t("announce.instructions") } }}
    >
      <div className="relative flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 sm:snap-none sm:px-6 md:px-7" role="list" aria-label={t("label")}>
        {stages.map((stage, index) => (
          <KanbanColumn
            key={stage.id}
            index={index}
            slug={slug}
            stage={stage}
            stages={stages}
            deals={columns[stage.id] ?? []}
            currency={currency}
            onMoveTo={moveTo}
          />
        ))}
      </div>
      <DragOverlay dropAnimation={{ duration: 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }}>{activeDeal ? <DealCardBody deal={activeDeal} slug={slug} overlay /> : null}</DragOverlay>
    </DndContext>
  );
}

function KanbanColumn({
  index,
  slug,
  stage,
  stages,
  deals,
  currency,
  onMoveTo,
}: {
  index: number;
  slug: string;
  stage: Stage;
  stages: Stage[];
  deals: BoardDeal[];
  currency: string;
  onMoveTo: (dealId: string, stageId: string) => void;
}) {
  const t = useTranslations("app.deals.board");
  const money = useMoney();
  const { setNodeRef, isOver } = useDroppable({ id: stage.id, data: { type: "stage" } });

  const totals = new Map<string, number>();
  for (const deal of deals) totals.set(deal.currency, (totals.get(deal.currency) ?? 0) + deal.amount);
  const others = [...totals.entries()].filter(([code]) => code !== currency);

  return (
    <section
      role="listitem"
      aria-labelledby={`stage-${stage.id}`}
      className={cn(
        "relative flex w-[85vw] max-w-80 shrink-0 snap-start flex-col overflow-hidden rounded-2xl bg-surface/80 ring-1 ring-white/[0.06] transition-[box-shadow,background-color] duration-200 sm:w-72",
        isOver && "bg-primary/[0.04] ring-primary/40",
      )}
    >
      {/* Stage progress: how far along the pipeline this stage is (its win probability). */}
      <div aria-hidden className="h-0.5 bg-white/[0.05]">
        <div className={cn("h-full", TONE_FILL[toneAt(index)])} style={{ width: `${Math.min(Math.max(stage.probability, 0), 100)}%` }} />
      </div>
      <header className="grid gap-1 px-3.5 pt-3.5 pb-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id={`stage-${stage.id}`} className="truncate text-sm font-bold tracking-[-0.01em]">
            {stage.name}
          </h2>
          <span className="flex h-5 min-w-6 items-center justify-center rounded-full bg-white/[0.07] px-1.5 text-[0.6875rem] font-medium text-foreground/80 tabular-nums" aria-label={t("count", { count: deals.length })}>
            {deals.length}
          </span>
        </div>
        <p className="text-xs text-muted-foreground tabular-nums">
          <span className="font-semibold text-foreground">{money(totals.get(currency) ?? 0, currency)}</span>
          {" · "}
          {t("probability", { value: stage.probability })}
        </p>
        {others.length > 0 ? (
          <p className="text-xs text-muted-foreground tabular-nums">
            {others.map(([code, amount]) => `+ ${money(amount, code)}`).join(" ")}
          </p>
        ) : null}
      </header>
      <SortableContext id={stage.id} items={deals.map((deal) => deal.id)} strategy={verticalListSortingStrategy}>
        <ol ref={setNodeRef} className="grid min-h-24 flex-1 content-start gap-2 px-2 pb-2.5">
          {deals.map((deal) => (
            <SortableDealCard
              key={deal.id}
              deal={deal}
              slug={slug}
              stages={stages}
              onMoveTo={(stageId) => onMoveTo(deal.id, stageId)}
            />
          ))}
          {deals.length === 0 ? (
            <li className="rounded-xl border border-dashed border-white/10 px-3 py-7 text-center text-xs text-muted-foreground">{t("emptyColumn")}</li>
          ) : null}
        </ol>
      </SortableContext>
    </section>
  );
}
