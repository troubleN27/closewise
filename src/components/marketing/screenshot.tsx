import Image from "next/image";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

export const SCREENSHOTS = ["deals", "deal", "contacts", "contact", "tasks", "dashboard"] as const;
export type ScreenshotName = (typeof SCREENSHOTS)[number];

export const SCREENSHOT_SIZE = { width: 1440, height: 900 } as const;

export function screenshotPath(locale: Locale, name: ScreenshotName) {
  return `/screenshots/${locale}-${name}.png`;
}

/**
 * A real product screenshot (taken by `npm run screenshots`) in the visitor's language,
 * in a dark frame with a faint window bar and a teal glow underneath.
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
    <figure className={cn("relative isolate", className)}>
      <div
        aria-hidden
        className="absolute -inset-x-6 -bottom-8 top-1/3 -z-10 rounded-[40px] [background-image:radial-gradient(60%_60%_at_50%_60%,rgb(0_201_255/22%),transparent_70%)] blur-2xl"
      />
      <div className="overflow-hidden rounded-2xl bg-surface p-1.5 shadow-[0_40px_90px_-40px_rgb(0_0_0/95%)] ring-1 ring-white/10">
        <div aria-hidden className="flex items-center gap-1.5 px-2.5 pt-1 pb-2">
          <span className="size-2 rounded-full bg-white/15" />
          <span className="size-2 rounded-full bg-white/15" />
          <span className="size-2 rounded-full bg-white/15" />
        </div>
        <Image
          src={screenshotPath(locale, name)}
          alt={alt}
          {...SCREENSHOT_SIZE}
          sizes={sizes}
          priority={priority}
          className="h-auto w-full rounded-[11px]"
        />
      </div>
    </figure>
  );
}
