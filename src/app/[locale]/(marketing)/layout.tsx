import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";

export default function MarketingLayout({ children }: LayoutProps<"/[locale]">) {
  return (
    <div className="flex min-h-svh flex-col">
      <SiteHeader />
      <main id="main" className="relative isolate flex-1 overflow-x-clip">
        {children}
      </main>
      <SiteFooter />
      {/* Film grain over the whole site (see `grain` in globals.css). */}
      <div aria-hidden className="grain pointer-events-none fixed inset-0 z-[60]" />
    </div>
  );
}
