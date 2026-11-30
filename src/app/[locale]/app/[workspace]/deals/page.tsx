import type { Metadata } from "next";
import { EyeIcon } from "lucide-react";
import { isPipelineLocked } from "@/lib/plans";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { toLocale } from "@/i18n/routing";
import { PageHeader } from "@/components/app/page-header";
import { DealsView } from "@/components/crm/deals-view";
import { can, requireWorkspacePage } from "@/lib/access";
import { hasActiveFilters, parseDealFilters } from "@/lib/crm-filters";
import { listBoard, listDeals } from "@/server/deals";
import { listMemberOptions } from "@/server/members";
import { listPipelines, pickPipeline } from "@/server/pipelines";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/[workspace]/deals">): Promise<Metadata> {
  const t = await getTranslations({ locale: toLocale((await params).locale), namespace: "app.nav" });
  return { title: t("deals") };
}

export default async function DealsPage({ params, searchParams }: PageProps<"/[locale]/app/[workspace]/deals">) {
  const { locale: rawLocale, workspace: slug } = await params;
  const locale = toLocale(rawLocale);
  setRequestLocale(locale);
  const ctx = await requireWorkspacePage(locale, slug);
  const filters = parseDealFilters(await searchParams);

  const [t, tBilling, pipelines, members] = await Promise.all([
    getTranslations("app.nav"),
    getTranslations("app.billing"),
    listPipelines(ctx),
    listMemberOptions(ctx),
  ]);
  const pipeline = pickPipeline(pipelines, filters.pipeline);
  if (!pipeline) throw new Error("Workspace has no pipeline");

  const [board, list] = await Promise.all([
    filters.view === "board" ? listBoard(ctx, pipeline.id, filters) : null,
    filters.view === "list" ? listDeals(ctx, pipeline.id, filters) : null,
  ]);
  const filtered =
    filters.view === "board" ? Boolean(filters.q || filters.owner) : hasActiveFilters(filters);

  return (
    <>
      <PageHeader title={t("deals")} />
      {isPipelineLocked(ctx.plan, pipeline) ? (
        <p role="status" className="flex items-center gap-2 border-b border-warning/30 bg-warning/10 px-4 py-2 text-sm sm:px-6">
          <EyeIcon className="size-4 shrink-0 text-warning" aria-hidden />
          {tBilling("lockedPipeline")}
        </p>
      ) : null}
      <DealsView
        slug={ctx.slug}
        locale={locale}
        currency={ctx.currency}
        pipelines={pipelines}
        pipeline={pipeline}
        filters={filters}
        filtered={filtered}
        members={members}
        currentUserId={ctx.userId}
        canDelete={can(ctx.role, "record.delete")}
        board={board ?? undefined}
        list={list ?? undefined}
      />
    </>
  );
}
