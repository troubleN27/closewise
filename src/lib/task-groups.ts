/**
 * "My tasks" groups (SPEC §6.4) in the viewer's time zone: overdue, today, the rest of this
 * week (Monday–Sunday), later, and without a due date. Pure, so it is unit-tested with fixed clocks.
 */
export const TASK_GROUPS = ["overdue", "today", "week", "later", "noDue"] as const;
export type TaskGroup = (typeof TASK_GROUPS)[number];

/** "YYYY-MM-DD" of an instant in a time zone. */
export function dayKey(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

const dayNumber = (key: string) => Math.round(Date.parse(`${key}T00:00:00Z`) / 86_400_000);

export function taskGroup(dueAt: Date | string | null, now: Date, timeZone: string): TaskGroup {
  if (!dueAt) return "noDue";
  const due = typeof dueAt === "string" ? new Date(dueAt) : dueAt;
  if (due.getTime() < now.getTime()) return "overdue";
  const today = dayNumber(dayKey(now, timeZone));
  const day = dayNumber(dayKey(due, timeZone));
  if (day === today) return "today";
  // Monday = 0 … Sunday = 6 (1970-01-01, day 0, was a Thursday).
  const weekday = (today + 3) % 7;
  const sunday = today + (6 - weekday);
  return day <= sunday ? "week" : "later";
}

/** Tasks split into groups, keeping their order (the server sorts by due date). */
export function groupTasks<T extends { dueAt: Date | string | null }>(tasks: T[], now: Date, timeZone: string) {
  const groups: Record<TaskGroup, T[]> = { overdue: [], today: [], week: [], later: [], noDue: [] };
  for (const task of tasks) groups[taskGroup(task.dueAt, now, timeZone)].push(task);
  return groups;
}
