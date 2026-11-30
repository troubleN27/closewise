import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { toLocale } from "@/i18n/routing";
import { PipelinesSettings } from "@/components/settings/pipelines-settings";
import { can, requireWorkspacePage } from "@/lib/access";
import { listPipelines } from "@/server/pipelines";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/[workspace]/settings/pipelines">): Promise<Metadata> {
  const t = await getTranslations({ locale: toLocale((await params).locale), namespace: "app.settings.tabs" });
  return { title: t("pipelines") };
}

/** Pipelines and stages (admins and the owner, SPEC §4.2). */
export default async function PipelinesSettingsPage({ params }: PageProps<"/[locale]/app/[workspace]/settings/pipelines">) {
  const { locale: rawLocale, workspace: slug } = await params;
  const locale = toLocale(rawLocale);
  setRequestLocale(locale);
  const ctx = await requireWorkspacePage(locale, slug);
  if (!can(ctx.role, "pipelines.manage")) notFound();
  const pipelines = await listPipelines(ctx);
  return <PipelinesSettings slug={ctx.slug} pipelines={pipelines} plan={ctx.plan} />;
}
