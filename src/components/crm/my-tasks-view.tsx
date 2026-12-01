"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ListChecksIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/crm/empty-state";
import { ListPagination } from "@/components/crm/list-controls";
import { TaskRowItem, TASK_ICONS, useTaskCompletion, type TaskItem, type TaskListContext } from "@/components/crm/task-list";
import { TASK_TONE, TONE_TEXT } from "@/lib/tones";
import { TaskSheet } from "@/components/crm/task-sheet";
import { useListQuery } from "@/components/crm/use-list-query";
import { useNow } from "@/components/crm/use-now";
import { TASK_TYPES } from "@/lib/crm-constants";
import type { TaskFilters } from "@/lib/crm-filters";
import { TASK_GROUPS, groupTasks } from "@/lib/task-groups";

type Props = {
  context: TaskListContext;
  filters: TaskFilters;
  open: { rows: TaskItem[]; truncated: boolean };
  completed: { rows: TaskItem[]; total: number } | null;
  /** Task opened for editing from the global search (`?task=`). */
  focusTask: TaskItem | null;
};

const ALL = "__all__";

/** "My tasks" (PRD §8.4): open tasks grouped by due date in the browser's time zone. */
export function MyTasksView({ context, filters, open, completed, focusTask }: Props) {
  const t = useTranslations("app.tasks");
  const tTypes = useTranslations("app.tasks.types");
  const { setQuery, pending } = useListQuery();
  const { isDone, toggle } = useTaskCompletion(context.slug);
  const [creating, setCreating] = useState(false);
  const [focused, setFocused] = useState(Boolean(focusTask));
  const now = useNow();

  const groups = useMemo(() => {
    if (now === null) return null;
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return groupTasks(open.rows, new Date(now), timeZone);
  }, [now, open.rows]);

  const assigneeValue = filters.assignee === "me" ? "me" : filters.assignee === "all" ? ALL : filters.assignee;

  return (
    <div className="grid gap-5 p-4 sm:p-6 md:px-7">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("filters")}>
        <Select value={assigneeValue} onValueChange={(value) => setQuery({ assignee: value === "me" ? null : value === ALL ? "all" : value })}>
          <SelectTrigger className="w-full sm:w-52" aria-label={t("fields.assignee")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="me">{t("assigneeMe")}</SelectItem>
            <SelectItem value={ALL}>{t("assigneeAll")}</SelectItem>
            {context.members
              .filter((member) => member.userId !== context.currentUserId)
              .map((member) => (
                <SelectItem key={member.userId} value={member.userId}>
                  {member.name}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
        <div className="flex flex-wrap gap-1" role="group" aria-label={t("fields.type")}>
          <Button variant={filters.type ? "ghost" : "secondary"} size="sm" aria-pressed={!filters.type} onClick={() => setQuery({ type: null })}>
            {t("anyType")}
          </Button>
          {TASK_TYPES.map((type) => {
            const Icon = TASK_ICONS[type];
            const active = filters.type === type;
            return (
              <Button key={type} variant={active ? "secondary" : "ghost"} size="sm" aria-pressed={active} onClick={() => setQuery({ type: active ? null : type })}>
                <Icon aria-hidden className={TONE_TEXT[TASK_TONE[type]]} />
                {tTypes(type)}
              </Button>
            );
          })}
        </div>
        <div className="flex items-center gap-2 sm:ml-2">
          <Checkbox id="show-done" checked={filters.done} onCheckedChange={(value) => setQuery({ done: value ? "1" : null })} />
          <Label htmlFor="show-done" className="font-normal">
            {t("showDone")}
          </Label>
        </div>
        <Button className="ml-auto" onClick={() => setCreating(true)}>
          <PlusIcon aria-hidden />
          <span className="hidden sm:inline">{t("new")}</span>
          <span className="sr-only sm:hidden">{t("new")}</span>
        </Button>
      </div>

      <div className="grid gap-6 transition-opacity" style={{ opacity: pending ? 0.6 : 1 }} aria-busy={pending}>
        {open.rows.length === 0 ? (
          <EmptyState icon={ListChecksIcon} title={t("emptyTitle")} text={t("emptyText")} />
        ) : groups === null ? (
          <div className="grid gap-2" aria-label={t("loading")}>
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : (
          TASK_GROUPS.filter((group) => groups[group].length > 0).map((group) => (
            <section key={group} aria-labelledby={`group-${group}`} className="grid gap-2">
              <h2 id={`group-${group}`} className={group === "overdue" ? "text-sm font-semibold text-destructive" : "text-sm font-semibold"}>
                {t(`groups.${group}`)} <span className="font-normal text-muted-foreground tabular-nums">{groups[group].length}</span>
              </h2>
              <ul className="divide-y divide-white/[0.05] overflow-hidden rounded-2xl bg-card ring-1 ring-white/[0.07]">
                {groups[group].map((task) => (
                  <TaskRowItem key={task.id} task={task} done={isDone(task)} onToggle={(done) => void toggle(task, done)} context={context} />
                ))}
              </ul>
            </section>
          ))
        )}
        {open.truncated ? <p className="text-xs text-muted-foreground">{t("truncated")}</p> : null}

        {completed ? (
          <section aria-labelledby="group-done" className="grid gap-2">
            <h2 id="group-done" className="text-sm font-semibold">
              {t("groups.done")} <span className="font-normal text-muted-foreground tabular-nums">{completed.total}</span>
            </h2>
            {completed.rows.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("noDone")}</p>
            ) : (
              <ul className="divide-y divide-white/[0.05] overflow-hidden rounded-2xl bg-card ring-1 ring-white/[0.07]">
                {completed.rows.map((task) => (
                  <TaskRowItem key={task.id} task={task} done={isDone(task)} onToggle={(done) => void toggle(task, done)} context={context} />
                ))}
              </ul>
            )}
            <ListPagination page={filters.page} total={completed.total} onPage={(page) => setQuery({ page: String(page) })} />
          </section>
        ) : null}
      </div>

      <TaskSheet slug={context.slug} open={creating} onOpenChange={setCreating} members={context.members} currentUserId={context.currentUserId} />
      {focusTask ? (
        <TaskSheet
          slug={context.slug}
          open={focused}
          onOpenChange={(next) => {
            setFocused(next);
            if (!next) setQuery({ task: null });
          }}
          task={focusTask}
          members={context.members}
          currentUserId={context.currentUserId}
        />
      ) : null}
    </div>
  );
}
