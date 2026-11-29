import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { UsersIcon } from "lucide-react";
import { toLocale } from "@/i18n/routing";
import { SectionEmptyPage } from "@/components/app/section-placeholder";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/[workspace]/contacts">): Promise<Metadata> {
  const t = await getTranslations({ locale: toLocale((await params).locale), namespace: "app.nav" });
  return { title: t("contacts") };
}

export default async function ContactsPage({ params }: PageProps<"/[locale]/app/[workspace]/contacts">) {
  const { locale } = await params;
  return <SectionEmptyPage locale={locale} section="contacts" icon={UsersIcon} />;
}
