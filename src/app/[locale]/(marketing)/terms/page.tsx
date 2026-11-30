import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { toLocale } from "@/i18n/routing";
import { LegalPage } from "@/components/marketing/legal-page";
import { marketingMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/terms">): Promise<Metadata> {
  const locale = toLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "legal.terms" });
  return marketingMetadata({ locale, path: "/terms", title: t("metaTitle"), description: t("intro") });
}

export default async function TermsPage({ params }: PageProps<"/[locale]/terms">) {
  setRequestLocale(toLocale((await params).locale));
  return <LegalPage document="terms" />;
}
