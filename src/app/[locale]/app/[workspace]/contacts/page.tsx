import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { toLocale } from "@/i18n/routing";
import { PageHeader } from "@/components/app/page-header";
import { ContactsView } from "@/components/crm/contacts-view";
import { can, requireWorkspacePage } from "@/lib/access";
import { hasActiveFilters, parseContactFilters } from "@/lib/crm-filters";
import { getCompanyOption } from "@/server/companies";
import { hasContacts, listContacts, listContactTags } from "@/server/contacts";
import { listMemberOptions } from "@/server/members";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/[workspace]/contacts">): Promise<Metadata> {
  const t = await getTranslations({ locale: toLocale((await params).locale), namespace: "app.nav" });
  return { title: t("contacts") };
}

export default async function ContactsPage({ params, searchParams }: PageProps<"/[locale]/app/[workspace]/contacts">) {
  const { locale: rawLocale, workspace: slug } = await params;
  const locale = toLocale(rawLocale);
  setRequestLocale(locale);
  const ctx = await requireWorkspacePage(locale, slug);
  const filters = parseContactFilters(await searchParams);
  const filtered = hasActiveFilters(filters);

  const [t, { rows, total }, anyContacts, members, tags, companyFilter] = await Promise.all([
    getTranslations("app.nav"),
    listContacts(ctx, filters),
    filtered ? hasContacts(ctx) : Promise.resolve(null),
    listMemberOptions(ctx),
    listContactTags(ctx),
    getCompanyOption(ctx, filters.company),
  ]);

  return (
    <>
      <PageHeader title={t("contacts")} />
      <ContactsView
        slug={ctx.slug}
        locale={locale}
        rows={rows}
        total={total}
        filters={filters}
        filtered={filtered}
        hasAny={anyContacts ?? total > 0}
        members={members}
        tags={tags}
        companyFilter={companyFilter}
        currentUserId={ctx.userId}
        canDelete={can(ctx.role, "record.delete")}
        importMode={!can(ctx.role, "csv.import") || ctx.readOnly ? "none" : ctx.isGuest ? "guest" : ctx.limits.csvImport ? "enabled" : "upgrade"}
      />
    </>
  );
}
