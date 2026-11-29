import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { KanbanSquareIcon } from "lucide-react";
import { toLocale } from "@/i18n/routing";
import { SectionEmptyPage } from "@/components/app/section-placeholder";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/[workspace]/deals">): Promise<Metadata> {
  const t = await getTranslations({ locale: toLocale((await params).locale), namespace: "app.nav" });
  return { title: t("deals") };
}

export default async function DealsPage({ params }: PageProps<"/[locale]/app/[workspace]/deals">) {
  const { locale } = await params;
  return <SectionEmptyPage locale={locale} section="deals" icon={KanbanSquareIcon} />;
}
