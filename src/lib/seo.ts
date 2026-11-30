import type { Metadata } from "next";
import { routing, type Locale } from "@/i18n/routing";

/** Public pages listed in the sitemap (paths without the locale prefix). */
export const MARKETING_PATHS = ["", "/pricing", "/terms", "/privacy"] as const;
export type MarketingPath = (typeof MARKETING_PATHS)[number];

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

/** Language alternates of a public page, e.g. `{ ru: "/ru/pricing", en: "/en/pricing" }`. */
export function languageAlternates(path: MarketingPath): Record<string, string> {
  return {
    ...Object.fromEntries(routing.locales.map((locale) => [locale, `/${locale}${path}`])),
    "x-default": `/${routing.defaultLocale}${path}`,
  };
}

/** Canonical URL, language alternates and Open Graph data of a public page (SPEC §9). */
export function marketingMetadata(params: {
  locale: Locale;
  path: MarketingPath;
  title: string;
  description: string;
  /** The home page uses the full title instead of the "%s · Closewise" template. */
  absoluteTitle?: boolean;
}): Metadata {
  const { locale, path, title, description } = params;
  const url = `/${locale}${path}`;
  // Set explicitly: a page's own `openGraph` replaces the image of `[locale]/opengraph-image.tsx`.
  const image = { url: `/${locale}/opengraph-image`, width: 1200, height: 630, alt: "Closewise" };
  return {
    title: params.absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: url, languages: languageAlternates(path) },
    openGraph: {
      type: "website",
      siteName: "Closewise",
      title,
      description,
      url,
      locale: locale === "ru" ? "ru_RU" : "en_US",
      alternateLocale: routing.locales.filter((item) => item !== locale).map((item) => (item === "ru" ? "ru_RU" : "en_US")),
      images: [image],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
