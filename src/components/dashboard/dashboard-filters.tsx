"use client";

import { useTranslations } from "next-intl";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { OwnerSelect, type MemberOption } from "@/components/crm/owner-select";
import { useListQuery } from "@/components/crm/use-list-query";
import { DASHBOARD_PERIODS, type DashboardPeriod } from "@/lib/crm-filters";

const ALL = "__all__";

type Props = {
  period: DashboardPeriod;
  pipelineId?: string;
  ownerId?: string;
  pipelines: { id: string; name: string }[];
  members: MemberOption[];
  currentUserId: string;
};

/** Period, pipeline and owner filters kept in the URL (SPEC §8). */
export function DashboardFilters({ period, pipelineId, ownerId, pipelines, members, currentUserId }: Props) {
  const t = useTranslations("app.dashboard.filters");
  const { setQuery, pending } = useListQuery();

  return (
    <div role="group" aria-label={t("label")} className="flex flex-wrap items-center gap-2">
      <Select value={period} onValueChange={(value) => setQuery({ period: value === "this_month" ? null : value })}>
        <SelectTrigger className="w-full sm:w-48" aria-label={t("period")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {DASHBOARD_PERIODS.map((value) => (
            <SelectItem key={value} value={value}>
              {t(`periods.${value}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {pipelines.length > 1 ? (
        <Select value={pipelineId ?? ALL} onValueChange={(value) => setQuery({ pipeline: value === ALL ? null : value })}>
          <SelectTrigger className="w-full sm:w-48" aria-label={t("pipeline")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("allPipelines")}</SelectItem>
            {pipelines.map((pipeline) => (
              <SelectItem key={pipeline.id} value={pipeline.id}>
                {pipeline.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}
      <OwnerSelect
        members={members}
        currentUserId={currentUserId}
        value={ownerId ?? null}
        onChange={(value) => setQuery({ owner: value })}
        emptyLabel={t("allOwners")}
        className="w-full sm:w-52"
        aria-label={t("owner")}
      />
      {pending ? <Spinner className="text-muted-foreground" /> : null}
    </div>
  );
}
