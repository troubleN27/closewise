"use client";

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

  return (
    <nav aria-label={t("label")} className="px-4 pt-5 sm:px-6 md:px-7">
      <div className="flex w-fit max-w-full gap-0.5 overflow-x-auto rounded-full bg-surface-2 p-1 ring-1 ring-white/[0.07] [scrollbar-width:none]">
      {TABS.filter(
        (tab) => (tab.key !== "pipelines" || canManagePipelines) && (tab.key !== "billing" || canManageBilling),
      ).map((tab) => {
        const href = `${base}${tab.path}`;
        const active = pathname === href;
        return (
          <Link
            key={tab.key}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "shrink-0 rounded-full px-4 py-1.5 text-[0.8125rem] font-medium transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              active ? "bg-white/[0.1] text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t(tab.key)}
          </Link>
        );
      })}
      </div>
    </nav>
  );
}
