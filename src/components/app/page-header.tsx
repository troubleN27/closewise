import { getTranslations } from "next-intl/server";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { SearchPill } from "@/components/app/global-search";

/**
 * Page title bar: large title on the teal haze (reference "Dashboard Overview"),
 * page actions and the search pill on the right.
 */
export async function PageHeader({ title, actions }: { title: string; actions?: React.ReactNode }) {
  const t = await getTranslations("app");
  return (
    <header className="sticky top-0 z-20 shrink-0 border-b border-white/[0.06] bg-background">
      <div aria-hidden className="glow-top pointer-events-none absolute inset-0" />
      <div className="relative flex h-16 items-center gap-2 px-4 md:h-[4.5rem] md:gap-3 md:px-7">
        <SidebarTrigger className="-ml-1.5 md:hidden" aria-label={t("toggleSidebar")} />
        <h1 className="truncate text-lg font-bold tracking-[-0.02em] md:text-[1.5rem]">{title}</h1>
        <div className="ml-auto flex items-center gap-2">
          {actions}
          <SearchPill />
        </div>
      </div>
    </header>
  );
}
