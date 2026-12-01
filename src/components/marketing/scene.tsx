import Image from "next/image";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

/** Staged stills rendered by the Remotion project in `scenes/` (`npm run stills`). */
export type SceneName = "hero" | "contacts" | "contact" | "tasks" | "team" | "dashboard" | "won";

const SIZES: Record<SceneName, { width: number; height: number }> = {
  hero: { width: 2400, height: 1500 },
  contacts: { width: 2400, height: 1500 },
  contact: { width: 2400, height: 1500 },
  tasks: { width: 2400, height: 1500 },
  team: { width: 2400, height: 1500 },
  dashboard: { width: 2400, height: 1500 },
  won: { width: 1500, height: 1875 },
};

/** A staged scene: a real app capture with the cursor, highlights and floating cards baked in. */
export function Scene({
  locale,
  name,
  alt,
  priority = false,
  sizes = "(min-width: 1280px) 1100px, 100vw",
  className,
}: {
  locale: Locale;
  name: SceneName;
  alt: string;
  priority?: boolean;
  sizes?: string;
  className?: string;
}) {
  return (
    <Image
      src={`/scenes/${locale}-${name}.jpg`}
      alt={alt}
      {...SIZES[name]}
      sizes={sizes}
      priority={priority}
      className={cn("h-auto w-full [mask-image:radial-gradient(50%_50%_at_50%_50%,black_74%,transparent_100%)]", className)}
    />
  );
}
