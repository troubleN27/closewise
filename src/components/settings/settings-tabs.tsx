"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "workspace", path: "" },
  { key: "members", path: "/members" },
  { key: "pipelines", path: "/pipelines" },
  { key: "billing", path: "/billing" },
  { key: "profile", path: "/profile" },
] as const;

/**
 * Settings sections as a pill bar. Like the dashboard period switch, a soft thumb slides under
 * the current section (the settings layout stays mounted, so it moves between pages).
 */
export function SettingsTabs({
  slug,
  canManagePipelines,
  canManageBilling,
}: {
  slug: string;
  canManagePipelines: boolean;
  canManageBilling: boolean;
}) {
  const t = useTranslations("app.settings.tabs");
  const pathname = usePathname();
  const base = `/app/${slug}/settings`;
  const tabs = TABS.filter(
    (tab) => (tab.key !== "pipelines" || canManagePipelines) && (tab.key !== "billing" || canManageBilling),
  );
  const activeIndex = tabs.findIndex((tab) => pathname === `${base}${tab.path}`);

  const list = useRef<HTMLDivElement>(null);
  const links = useRef<(HTMLAnchorElement | null)[]>([]);
  const [thumb, setThumb] = useState<{ left: number; width: number } | null>(null);

  useLayoutEffect(() => {
    const link = links.current[activeIndex];
    if (!link) {
      setThumb(null);
      return;
    }
    setThumb({ left: link.offsetLeft, width: link.offsetWidth });
    link.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [activeIndex, tabs.length]);

  // Re-measure when the tabs change size (web font loaded, zoom, window width).
  useEffect(() => {
    const node = list.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      const link = links.current[activeIndex];
      if (link) setThumb({ left: link.offsetLeft, width: link.offsetWidth });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [activeIndex]);

  return (
    <nav aria-label={t("label")} className="px-4 pt-5 sm:px-6 md:px-7">
      <div className="w-fit max-w-full overflow-x-auto rounded-full bg-surface-2 ring-1 ring-white/[0.07] [scrollbar-width:none]">
        <div ref={list} className="relative flex w-max gap-0.5 p-1">
          {thumb ? (
            <span
              aria-hidden
              className="absolute inset-y-1 left-0 rounded-full bg-white/[0.1] shadow-[inset_0_1px_0_rgb(255_255_255/8%)] transition-[transform,width] duration-300 ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:transition-none"
              style={{ width: thumb.width, transform: `translateX(${thumb.left}px)` }}
            />
          ) : null}
          {tabs.map((tab, index) => {
            const active = index === activeIndex;
            return (
              <Link
                key={tab.key}
                ref={(node) => {
                  links.current[index] = node;
                }}
                href={`${base}${tab.path}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative z-10 shrink-0 rounded-full px-4 py-1.5 text-[0.8125rem] font-medium transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                  // Until the thumb is measured the active tab paints its own pill.
                  active && !thumb && "bg-white/[0.1]",
                )}
              >
                {t(tab.key)}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
