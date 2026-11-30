import { getFormatter, getTranslations } from "next-intl/server";
import { CheckCircle2Icon, CircleIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { LocalDate } from "@/components/crm/local-date";
import type { LinkedDeal, LinkedTask } from "@/server/related";

/** Read-only deals of a contact or company (deal management arrives with the pipeline). */
export async function LinkedDeals({ deals }: { deals: LinkedDeal[] }) {
  const [t, format] = await Promise.all([getTranslations("app.card"), getFormatter()]);
  if (deals.length === 0) return <p className="py-6 text-sm text-muted-foreground">{t("noDeals")}</p>;
  return (
    <ul className="divide-y rounded-lg border">
      {deals.map((deal) => (
        <li key={deal.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3 text-sm">
          <span className="min-w-0 flex-1 truncate font-medium">{deal.title}</span>
          {deal.stageName && deal.status === "open" ? <span className="text-muted-foreground">{deal.stageName}</span> : null}
          <span className="tabular-nums">
            {format.number(Number(deal.amount), { style: "currency", currency: deal.currency, maximumFractionDigits: 0 })}
          </span>
          <Badge
            variant={deal.status === "lost" ? "destructive" : "secondary"}
            className={deal.status === "won" ? "bg-success/15 text-success" : undefined}
          >
            {t(`dealStatus.${deal.status}`)}
          </Badge>
        </li>
      ))}
    </ul>
  );
}

export async function LinkedTasks({ tasks }: { tasks: LinkedTask[] }) {
  const t = await getTranslations("app.card");
  if (tasks.length === 0) return <p className="py-6 text-sm text-muted-foreground">{t("noTasks")}</p>;
  return (
    <ul className="divide-y rounded-lg border">
      {tasks.map((task) => {
        const Icon = task.completedAt ? CheckCircle2Icon : CircleIcon;
        return (
          <li key={task.id} className="flex items-center gap-3 p-3 text-sm">
            <Icon className={task.completedAt ? "size-4 text-success" : "size-4 text-muted-foreground"} aria-hidden />
            <span className={task.completedAt ? "flex-1 text-muted-foreground line-through" : "flex-1"}>{task.title}</span>
            <span className="text-xs text-muted-foreground">
              {task.completedAt
                ? t("done")
                : task.dueAt
                  ? <>{t("due")} <LocalDate value={task.dueAt} options={{ dateStyle: "medium", timeStyle: "short" }} /></>
                  : t("noDue")}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
