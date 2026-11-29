import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Building2Icon } from "lucide-react";
import { toLocale } from "@/i18n/routing";
import { SectionEmptyPage } from "@/components/app/section-placeholder";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/[workspace]/companies">): Promise<Metadata> {
  const t = await getTranslations({ locale: toLocale((await params).locale), namespace: "app.nav" });
  return { title: t("companies") };
}

export default async function CompaniesPage({ params }: PageProps<"/[locale]/app/[workspace]/companies">) {
  const { locale } = await params;
  return <SectionEmptyPage locale={locale} section="companies" icon={Building2Icon} />;
}
