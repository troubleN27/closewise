import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ListChecksIcon } from "lucide-react";
import { toLocale } from "@/i18n/routing";
import { SectionEmptyPage } from "@/components/app/section-placeholder";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/[workspace]/tasks">): Promise<Metadata> {
  const t = await getTranslations({ locale: toLocale((await params).locale), namespace: "app.nav" });
  return { title: t("tasks") };
}

export default async function TasksPage({ params }: PageProps<"/[locale]/app/[workspace]/tasks">) {
  const { locale } = await params;
  return <SectionEmptyPage locale={locale} section="tasks" icon={ListChecksIcon} />;
}
