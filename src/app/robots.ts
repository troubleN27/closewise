import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // The app, onboarding and auth flows are private or useless in search results.
      disallow: ["/api/", "/*/app", "/*/onboarding", "/*/accept-invitation", "/*/reset-password", "/*/verify-email"],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
