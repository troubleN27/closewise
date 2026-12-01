"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  CalendarClockIcon,
  CheckSquareIcon,
  MailIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PhoneIcon,
  Trash2Icon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/crm/confirm-dialog";
import { LocalDate } from "@/components/crm/local-date";
import type { MemberOption } from "@/components/crm/owner-select";
import { TaskSheet, type EditableTask } from "@/components/crm/task-sheet";
import { useNow } from "@/components/crm/use-now";
import { Link } from "@/i18n/navigation";
import { useAuthErrorMessage } from "@/lib/auth-errors";
import type { TaskType } from "@/lib/crm-constants";
import { TASK_TONE, TONE_TEXT } from "@/lib/tones";
import { canDeleteTask, type Role } from "@/lib/permissions";
import { deleteTask, setTaskCompleted } from "@/server/task-actions";

export type TaskItem = EditableTask & {
  completedAt: Date | string | null;
  assigneeName: string | null;
  createdBy: string | null;
};

export const TASK_ICONS: Record<TaskType, LucideIcon> = {
  call: PhoneIcon,
  meeting: UsersIcon,
  email: MailIcon,
  todo: CheckSquareIcon,
};

export type TaskListContext = {
  slug: string;
  members: MemberOption[];
  currentUserId: string;
  role: Role;
};

/**
 * Task completion with optimistic updates (SPEC §6.4): the checkbox flips at once and rolls back
 * on an error. Returns the shown state of each task and a toggle.
 */
export function useTaskCompletion(slug: string) {
  const t = useTranslations("app.tasks");
  const errorMessage = useAuthErrorMessage();
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});

  const isDone = (task: { id: string; completedAt: Date | string | null }) => overrides[task.id] ?? Boolean(task.completedAt);

  async function toggle(task: { id: string; title: string; completedAt: Date | string | null }, done: boolean, undo = true) {
    setOverrides((current) => ({ ...current, [task.id]: done }));
    const result = await setTaskCompleted(slug, task.id, done);
    if (!result.ok) {
      setOverrides((current) => ({ ...current, [task.id]: !done }));
      toast.error(errorMessage({ code: result.error }));
      return;
    }
    if (done && undo) {
      toast.success(t("completedToast", { title: task.title }), {
        action: { label: t("undo"), onClick: () => void toggle(task, false, false) },
      });
    }
  }

  return { isDone, toggle };
}

export function TaskRowItem({
  task,
  done,
  onToggle,
  context,
  showLinks = true,
}: {
  task: TaskItem;
  done: boolean;
  onToggle: (done: boolean) => void;
  context: TaskListContext;
  showLinks?: boolean;
}) {
  const t = useTranslations("app.tasks");
  const tTypes = useTranslations("app.tasks.types");
  const tTable = useTranslations("app.table");
  const errorMessage = useAuthErrorMessage();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const Icon = TASK_ICONS[task.type as TaskType] ?? CheckSquareIcon;
  const now = useNow();
  const overdue = !done && now !== null && task.dueAt !== null && new Date(task.dueAt).getTime() < now;
  const canDelete = canDeleteTask(context.role, context.currentUserId, task);
  const base = `/app/${context.slug}`;

  async function remove() {
    const result = await deleteTask(context.slug, task.id);
    if (!result.ok) {
      toast.error(errorMessage({ code: result.error }));
      return false;
    }
    toast.success(t("deleted"));
    return true;
  }

  return (
    <li className="flex items-start gap-3 px-4 py-3.5 text-sm transition-colors hover:bg-white/[0.02]">
      <Checkbox
        checked={done}
        onCheckedChange={(value) => onToggle(Boolean(value))}
        aria-label={done ? t("markUndone", { title: task.title }) : t("markDone", { title: task.title })}
        className="mt-0.5"
      />
      <div className="grid min-w-0 flex-1 gap-1">
        <button
          type="button"
          onClick={() => setEditing(true)}
          className={cn(
            "w-fit text-left font-medium break-words hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none rounded-sm",
            done && "text-muted-foreground line-through",
          )}
        >
          {task.title}
        </button>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Icon className={cn("size-3.5", TONE_TEXT[TASK_TONE[task.type as TaskType] ?? "orange"])} aria-hidden />
            {tTypes(task.type as TaskType)}
          </span>
          <span className={cn("inline-flex items-center gap-1", overdue && "font-medium text-destructive")}>
            <CalendarClockIcon className="size-3.5" aria-hidden />
            {task.dueAt ? (
              <>
                {overdue ? <span className="sr-only">{t("overdue")}:</span> : null}
                <LocalDate value={task.dueAt} options={{ dateStyle: "medium", timeStyle: "short" }} />
              </>
            ) : (
              t("noDue")
            )}
          </span>
          {task.assigneeName ? <span>{task.assigneeName}</span> : null}
          {showLinks && task.dealId && task.dealTitle ? (
            <Link href={`${base}/deals/${task.dealId}`} className="hover:text-foreground hover:underline">
              {task.dealTitle}
            </Link>
          ) : null}
          {showLinks && task.contactId && task.contactName ? (
            <Link href={`${base}/contacts/${task.contactId}`} className="hover:text-foreground hover:underline">
              {task.contactName}
            </Link>
          ) : null}
          {showLinks && task.companyId && task.companyName ? (
            <Link href={`${base}/companies/${task.companyId}`} className="hover:text-foreground hover:underline">
              {task.companyName}
            </Link>
          ) : null}
        </div>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="size-7" aria-label={t("actions", { title: task.title })}>
            <MoreHorizontalIcon aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setEditing(true)}>
            <PencilIcon aria-hidden />
            {tTable("edit")}
          </DropdownMenuItem>
          {canDelete ? (
            <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>
              <Trash2Icon aria-hidden />
              {tTable("delete")}
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      <TaskSheet
        slug={context.slug}
        open={editing}
        onOpenChange={setEditing}
        task={task}
        members={context.members}
        currentUserId={context.currentUserId}
      />
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={t("deleteTitle", { title: task.title })}
        description={t("deleteText")}
        confirmLabel={tTable("delete")}
        onConfirm={remove}
      />
    </li>
  );
}
