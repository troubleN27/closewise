import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { languageAlternates, MARKETING_PATHS, siteUrl } from "@/lib/seo";

/** Public pages in both languages (SPEC §9); the app itself is not indexed. */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return MARKETING_PATHS.flatMap((path) =>
    routing.locales.map((locale) => ({
      url: `${base}/${locale}${path}`,
      changeFrequency: path === "" || path === "/pricing" ? ("weekly" as const) : ("yearly" as const),
      priority: path === "" ? 1 : path === "/pricing" ? 0.8 : 0.3,
      alternates: {
        languages: Object.fromEntries(
          Object.entries(languageAlternates(path)).map(([lang, href]) => [lang, `${base}${href}`]),
        ),
      },
    })),
  );
}
