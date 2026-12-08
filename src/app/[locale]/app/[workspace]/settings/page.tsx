import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { toLocale } from "@/i18n/routing";
import { DeleteWorkspaceCard } from "@/components/settings/delete-workspace-card";
import { SampleDataCard } from "@/components/settings/sample-data-card";
import { WorkspaceSettingsForm } from "@/components/settings/workspace-settings-form";
import { can, canWrite, requireWorkspacePage } from "@/lib/access";
import { CURRENCIES, type Currency } from "@/lib/validations/workspace";
import { hasSampleData } from "@/server/sample-data";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/[workspace]/settings">): Promise<Metadata> {
  const t = await getTranslations({ locale: toLocale((await params).locale), namespace: "app.settings.tabs" });
  return { title: t("workspace") };
}

export default async function WorkspaceSettingsPage({ params }: PageProps<"/[locale]/app/[workspace]/settings">) {
  const { locale: rawLocale, workspace: slug } = await params;
  const locale = toLocale(rawLocale);
  setRequestLocale(locale);
  const ctx = await requireWorkspacePage(locale, slug);

  const showSamples = canWrite(ctx, "workspace.settings") && (await hasSampleData(ctx.organizationId));
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/^https?:\/\//, "");
  const currency: Currency = (CURRENCIES as readonly string[]).includes(ctx.currency)
    ? (ctx.currency as Currency)
    : "USD";

  return (
    <>
      <WorkspaceSettingsForm
        slug={ctx.slug}
        canEdit={can(ctx.role, "workspace.settings")}
        address={`${appUrl}/${locale}/app/${ctx.slug}`}
        defaults={{ name: ctx.name, currency, logo: ctx.logo }}
      />
      {showSamples ? <SampleDataCard slug={ctx.slug} /> : null}
      {can(ctx.role, "workspace.delete") ? <DeleteWorkspaceCard slug={ctx.slug} name={ctx.name} guest={ctx.isGuest} /> : null}
    </>
  );
}
