import Image from "next/image";
import type { Locale } from "@/i18n/routing";
import { SCREENSHOT_IMAGES } from "@/lib/screenshot-images";
import { cn } from "@/lib/utils";

/** Screens captured by `npm run screenshots`; `-content` is the page without the sidebar. */
export type ScreenshotName =
  | "deals"
  | "deal-content"
  | "contacts-content"
  | "tasks-content"
  | "members-content"
  | "dashboard-content";

/**
 * A real screenshot of the app (3x), in the visitor's language, served as AVIF/WebP at full quality so
 * text stays crisp. Static imports give each version its own URL (no stale cached copy after a re-shoot).
 */
export function Screenshot({
  locale,
  name,
  alt,
  priority = false,
  sizes: sizesAttr = "(min-width: 1280px) 900px, 100vw",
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
    <Image
      src={SCREENSHOT_IMAGES[`${locale}-${name}`]}
      alt={alt}
      sizes={sizesAttr}
      priority={priority}
      quality={100}
      className={cn("block h-auto w-full", className)}
    />
  );
}
