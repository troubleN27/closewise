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
    <nav aria-label={t("label")} className="-mb-px flex gap-1 overflow-x-auto border-b px-4 sm:px-6">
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
              "shrink-0 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-t-md",
              active
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t(tab.key)}
          </Link>
        );
      })}
    </nav>
  );
}
