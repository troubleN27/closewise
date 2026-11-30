import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { toLocale } from "@/i18n/routing";
import { PageHeader } from "@/components/app/page-header";
import { MyTasksView } from "@/components/crm/my-tasks-view";
import { requireWorkspacePage } from "@/lib/access";
import { parseTaskFilters } from "@/lib/crm-filters";
import { isUuid } from "@/lib/uuid";
import { listMemberOptions } from "@/server/members";
import { getTask, listCompletedTasks, listOpenTasks } from "@/server/tasks";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/[workspace]/tasks">): Promise<Metadata> {
  const t = await getTranslations({ locale: toLocale((await params).locale), namespace: "app.tasks" });
  return { title: t("title") };
}

export default async function TasksPage({ params, searchParams }: PageProps<"/[locale]/app/[workspace]/tasks">) {
  const { locale: rawLocale, workspace: slug } = await params;
  const locale = toLocale(rawLocale);
  setRequestLocale(locale);
  const ctx = await requireWorkspacePage(locale, slug);
  const query = await searchParams;
  const filters = parseTaskFilters(query);
  const focusId = typeof query.task === "string" && isUuid(query.task) ? query.task : null;

  const [t, open, completed, members, focusTask] = await Promise.all([
    getTranslations("app.tasks"),
    listOpenTasks(ctx, filters),
    filters.done ? listCompletedTasks(ctx, filters) : null,
    listMemberOptions(ctx),
    focusId ? getTask(ctx, focusId) : null,
  ]);

  return (
    <>
      <PageHeader title={t("title")} />
      <MyTasksView
        // A new focused task remounts the view so its sheet opens.
        key={focusTask?.id ?? "tasks"}
        context={{ slug: ctx.slug, members, currentUserId: ctx.userId, role: ctx.role }}
        filters={filters}
        open={open}
        completed={completed}
        focusTask={focusTask}
      />
    </>
  );
}
