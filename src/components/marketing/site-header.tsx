import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { HomeLink } from "@/components/marketing/home-link";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/brand/logo";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { MobileNav } from "@/components/marketing/mobile-nav";
import { getSession } from "@/server/session";

export async function SiteHeader() {
  const [t, tCommon, session] = await Promise.all([
    getTranslations("marketing.nav"),
    getTranslations("common"),
    getSession(),
  ]);
  const signedIn = Boolean(session);
  const links = [
    { href: "/#features", label: t("features") },
    { href: "/pricing", label: t("pricing") },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-black/85">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-2 px-4 sm:px-6 md:h-[4.5rem] lg:px-8">
        <HomeLink label={tCommon("brand")} className="mr-6 rounded-md">
          <Logo />
        </HomeLink>
        <nav aria-label={t("menu")} className="hidden items-center gap-0.5 rounded-full bg-surface-2/80 p-1 ring-1 ring-white/[0.07] md:flex">
          {links.map((link) => (
            <Button key={link.href} asChild variant="ghost" size="sm" className="h-7 rounded-full px-3.5">
              <Link href={link.href}>{link.label}</Link>
            </Button>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <LocaleSwitcher />
          {signedIn ? (
            <Button asChild size="sm" className="hidden sm:inline-flex">
              <Link href="/app">{tCommon("openApp")}</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
                <Link href="/sign-in">{tCommon("signIn")}</Link>
              </Button>
              <Button asChild size="sm" className="hidden sm:inline-flex">
                <Link href="/sign-up">{tCommon("startFree")}</Link>
              </Button>
            </>
          )}
          <MobileNav
            title={t("menu")}
            links={links}
            actions={
              signedIn
                ? [{ href: "/app", label: tCommon("openApp"), primary: true }]
                : [
                    { href: "/sign-in", label: tCommon("signIn") },
                    { href: "/sign-up", label: tCommon("startFree"), primary: true },
                  ]
            }
          />
        </div>
      </div>
    </header>
  );
}
