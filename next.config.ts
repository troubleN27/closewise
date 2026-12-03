import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // End-to-end tests run their own dev server next to `npm run dev`, in a separate build folder.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Site screenshots are large stills with fine text: modern formats, and 100 allowed for them.
  images: { formats: ["image/avif", "image/webp"], qualities: [75, 100] },
  // Emails attach the logo PNG from disk (src/emails/logo.ts): keep it in every server bundle.
  outputFileTracingIncludes: { "/**": ["./public/brand/logo-mark.png"] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
