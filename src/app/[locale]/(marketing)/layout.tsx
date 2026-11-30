import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";

export default function MarketingLayout({ children }: LayoutProps<"/[locale]">) {
  return (
    <div className="flex min-h-svh flex-col">
      <SiteHeader />
      <main id="main" className="relative isolate flex-1 overflow-x-clip">
        <div
          aria-hidden
          className="glow-top pointer-events-none absolute inset-x-0 top-0 -z-10 h-[26rem] sm:h-[34rem]"
          style={{ backgroundSize: "100% 100%" }}
        />
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
