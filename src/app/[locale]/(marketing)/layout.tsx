import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { ScrollTopOnLoad } from "@/components/marketing/home-link";

export default function MarketingLayout({ children }: LayoutProps<"/[locale]">) {
  return (
    <div className="flex min-h-svh flex-col">
      <SiteHeader />
      <main id="main" className="relative isolate flex-1 overflow-x-clip">
        {children}
      </main>
      <SiteFooter />
      <ScrollTopOnLoad />
    </div>
  );
}
