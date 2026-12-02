import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { BrandPanel } from "@/components/auth/brand-panel";
import { Reveal } from "@/components/motion/reveal";

/** Sign-in, sign-up and account screens: the form on the left, the brand panel on wide screens. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative isolate grid min-h-svh bg-background lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-6 lg:p-6">
      <div aria-hidden className="glow-top pointer-events-none absolute inset-x-0 top-0 -z-10 h-[26rem] lg:hidden" />
      <div className="flex min-h-svh flex-col lg:min-h-0">
        <header className="flex items-center justify-between px-4 py-4 sm:px-6 lg:px-4 lg:pt-2">
          <Link href="/" className="rounded-md focus-visible:outline-2 focus-visible:outline-ring">
            <Logo />
          </Link>
          <LocaleSwitcher />
        </header>
        <main className="flex flex-1 items-start justify-center px-4 pt-8 pb-16 sm:items-center sm:pt-0">
          <Reveal className="w-full max-w-[24rem]">{children}</Reveal>
        </main>
      </div>
      <BrandPanel />
      <div aria-hidden className="grain pointer-events-none fixed inset-0 z-[60]" />
    </div>
  );
}
