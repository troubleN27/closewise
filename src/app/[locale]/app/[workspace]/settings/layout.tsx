import { getTranslations, setRequestLocale } from "next-intl/server";
import { toLocale } from "@/i18n/routing";
import { PageHeader } from "@/components/app/page-header";
import { SettingsTabs } from "@/components/settings/settings-tabs";
import { can, requireWorkspacePage } from "@/lib/access";

export default async function SettingsLayout({ children, params }: LayoutProps<"/[locale]/app/[workspace]/settings">) {
  const { locale: rawLocale, workspace: slug } = await params;
  const locale = toLocale(rawLocale);
  setRequestLocale(locale);
  const ctx = await requireWorkspacePage(locale, slug);
  const t = await getTranslations("app.nav");

  return (
    <>
      <PageHeader title={t("settings")} />
      <SettingsTabs
        slug={ctx.slug}
        canManagePipelines={can(ctx.role, "pipelines.manage")}
        canManageBilling={can(ctx.role, "billing.manage")}
      />
      <div className="grid max-w-3xl gap-6 p-4 sm:p-6 md:px-7">{children}</div>
    </>
  );
}
