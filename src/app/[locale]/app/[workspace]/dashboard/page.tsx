import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { toLocale } from "@/i18n/routing";
import { PageHeader } from "@/components/app/page-header";
import { DashboardFilters } from "@/components/dashboard/dashboard-filters";
import { KeyMetrics, ProReports, StageTotals } from "@/components/dashboard/dashboard-sections";
import { TimezoneSync } from "@/components/dashboard/timezone-sync";
import { Reveal } from "@/components/motion/reveal";
import { requireWorkspacePage } from "@/lib/access";
import { parseDashboardFilters } from "@/lib/crm-filters";
import { withSampleProReports } from "@/lib/dashboard-sample";
import { TIME_ZONE_COOKIE, toTimeZone } from "@/lib/timezone";
import { getDashboard, resolveDashboardScope } from "@/server/dashboard";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/[workspace]/dashboard">): Promise<Metadata> {
  const t = await getTranslations({ locale: toLocale((await params).locale), namespace: "app.nav" });
  return { title: t("dashboard") };
}

export default async function DashboardPage({ params, searchParams }: PageProps<"/[locale]/app/[workspace]/dashboard">) {
  const { locale: rawLocale, workspace: slug } = await params;
  const locale = toLocale(rawLocale);
  setRequestLocale(locale);

  const ctx = await requireWorkspacePage(locale, slug);
  const filters = parseDashboardFilters(await searchParams);
  const timeZone = toTimeZone((await cookies()).get(TIME_ZONE_COOKIE)?.value);

  const [t, { scope, pipelines, members }] = await Promise.all([
    getTranslations("app.dashboard"),
    resolveDashboardScope(ctx, filters, { timeZone, now: new Date() }),
  ]);
  const data = await getDashboard(ctx, scope);

  return (
    <>
      <TimezoneSync serverTimeZone={timeZone} />
      <PageHeader title={t("title")} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 p-4 sm:p-6 md:gap-6 md:px-7">
        <DashboardFilters
          period={scope.period}
          pipelineId={scope.pipelineId}
          ownerId={scope.ownerId}
          pipelines={pipelines.map((pipeline) => ({ id: pipeline.id, name: pipeline.name }))}
          members={members}
          currentUserId={ctx.userId}
        />
        <KeyMetrics data={data} slug={ctx.slug} />
        <Reveal delay={0.15}>
          <StageTotals data={data} isDefault={!scope.pipelineId && pipelines.length > 1} />
        </Reveal>
        <Reveal onScroll>
          {data.pro ? <ProReports data={data} /> : <ProReports data={withSampleProReports(data)} locked />}
        </Reveal>
      </div>
    </>
  );
}
