"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TaskRowItem, useTaskCompletion, type TaskItem, type TaskListContext } from "@/components/crm/task-list";
import { TaskSheet, type TaskDefaults } from "@/components/crm/task-sheet";

/** Tasks tab of a deal, contact or company card with quick creation (SPEC §6.4). */
export function TasksPanel({
  tasks,
  context,
  defaults,
}: {
  tasks: TaskItem[];
  context: TaskListContext;
  defaults: TaskDefaults;
}) {
  const t = useTranslations("app.tasks");
  const tCard = useTranslations("app.card");
  const [creating, setCreating] = useState(false);
  const { isDone, toggle } = useTaskCompletion(context.slug);

  return (
    <div className="grid gap-3">
      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={() => setCreating(true)}>
          <PlusIcon aria-hidden />
          {t("new")}
        </Button>
      </div>
      {tasks.length === 0 ? (
        <p className="py-6 text-sm text-muted-foreground">{tCard("noTasks")}</p>
      ) : (
        <ul className="divide-y divide-white/[0.05] overflow-hidden rounded-2xl bg-card ring-1 ring-white/[0.07]">
          {tasks.map((task) => (
            <TaskRowItem
              key={task.id}
              task={task}
              done={isDone(task)}
              onToggle={(done) => void toggle(task, done)}
              context={context}
            />
          ))}
        </ul>
      )}
      <TaskSheet
        slug={context.slug}
        open={creating}
        onOpenChange={setCreating}
        members={context.members}
        currentUserId={context.currentUserId}
        defaults={defaults}
      />
    </div>
  );
}
