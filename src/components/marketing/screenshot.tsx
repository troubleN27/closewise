import Image from "next/image";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

export const SCREENSHOTS = ["deals", "deal", "contacts", "contact", "tasks", "dashboard"] as const;
export type ScreenshotName = (typeof SCREENSHOTS)[number];

export const SCREENSHOT_SIZE = { width: 1440, height: 900 } as const;

export function screenshotPath(locale: Locale, name: ScreenshotName, theme: "light" | "dark") {
  return `/screenshots/${locale}-${name}-${theme}.png`;
}

/**
 * A real product screenshot (taken by `npm run screenshots`) in the visitor's language,
 * with the light or dark version following the site theme.
 */
export function Screenshot({
  locale,
  name,
  alt,
  priority = false,
  sizes = "(min-width: 1024px) 60vw, 100vw",
  className,
}: {
  locale: Locale;
  name: ScreenshotName;
  alt: string;
  priority?: boolean;
  sizes?: string;
  className?: string;
}) {
  return (
    <figure
      className={cn(
        "overflow-hidden rounded-xl border bg-card shadow-[0_24px_60px_-28px_rgb(15_23_42/0.35)] dark:shadow-[0_24px_60px_-28px_rgb(0_0_0/0.8)]",
        className,
      )}
    >
      <Image
        src={screenshotPath(locale, name, "light")}
        alt={alt}
        {...SCREENSHOT_SIZE}
        sizes={sizes}
        priority={priority}
        className="h-auto w-full dark:hidden"
      />
      <Image
        src={screenshotPath(locale, name, "dark")}
        alt={alt}
        {...SCREENSHOT_SIZE}
        sizes={sizes}
        priority={priority}
        className="hidden h-auto w-full dark:block"
      />
    </figure>
  );
}
