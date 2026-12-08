import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { toLocale } from "@/i18n/routing";
import { PageHeader } from "@/components/app/page-header";
import { CompaniesView } from "@/components/crm/companies-view";
import { can, requireWorkspacePage } from "@/lib/access";
import { hasActiveFilters, parseCompanyFilters } from "@/lib/crm-filters";
import { hasCompanies, listCompanies } from "@/server/companies";
import { listMemberOptions } from "@/server/members";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/[workspace]/companies">): Promise<Metadata> {
  const t = await getTranslations({ locale: toLocale((await params).locale), namespace: "app.nav" });
  return { title: t("companies") };
}

export default async function CompaniesPage({ params, searchParams }: PageProps<"/[locale]/app/[workspace]/companies">) {
  const { locale: rawLocale, workspace: slug } = await params;
  const locale = toLocale(rawLocale);
  setRequestLocale(locale);
  const ctx = await requireWorkspacePage(locale, slug);
  const filters = parseCompanyFilters(await searchParams);
  const filtered = hasActiveFilters(filters);

  const [t, { rows, total }, anyCompanies, members] = await Promise.all([
    getTranslations("app.nav"),
    listCompanies(ctx, filters),
    filtered ? hasCompanies(ctx) : Promise.resolve(null),
    listMemberOptions(ctx),
  ]);

  return (
    <>
      <PageHeader title={t("companies")} />
      <CompaniesView
        slug={ctx.slug}
        locale={locale}
        rows={rows}
        total={total}
        filters={filters}
        filtered={filtered}
        hasAny={anyCompanies ?? total > 0}
        members={members}
        currentUserId={ctx.userId}
        canDelete={can(ctx.role, "record.delete")}
        importMode={!can(ctx.role, "csv.import") || ctx.readOnly ? "none" : ctx.isGuest ? "guest" : ctx.limits.csvImport ? "enabled" : "upgrade"}
      />
    </>
  );
}
