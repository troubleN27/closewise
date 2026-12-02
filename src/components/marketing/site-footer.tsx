import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";

export async function SiteFooter() {
  const [t, tNav, tCommon, tTerms, tPrivacy] = await Promise.all([
    getTranslations("marketing.footer"),
    getTranslations("marketing.nav"),
    getTranslations("common"),
    getTranslations("legal.terms"),
    getTranslations("legal.privacy"),
  ]);
  const groups = [
    {
      title: t("product"),
      links: [
        { href: "/#features", label: tNav("features") },
        { href: "/pricing", label: tNav("pricing") },
        { href: "/sign-in", label: tCommon("signIn") },
      ],
    },
    {
      title: t("legal"),
      links: [
        { href: "/terms", label: tTerms("title") },
        { href: "/privacy", label: tPrivacy("title") },
      ],
    },
  ];

  return (
    <footer className="relative isolate overflow-hidden border-t border-white/[0.06]">
      <div aria-hidden className="brand-fill absolute inset-x-0 top-0 h-px opacity-40" />
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:grid-cols-[1fr_auto_auto] sm:gap-20 sm:px-6 lg:px-8">
        <div>
          <Logo />
          <p className="mt-3 text-sm text-muted-foreground">{t("tagline")}</p>
          <p className="mt-6 text-sm text-muted-foreground">{t("rights", { year: new Date().getFullYear() })}</p>
        </div>
        {groups.map((group) => (
          <nav key={group.title} aria-label={group.title}>
            <h2 className="text-[0.6875rem] font-medium tracking-[0.12em] text-muted-foreground uppercase">{group.title}</h2>
            <ul className="mt-4 grid gap-2.5 text-sm text-foreground/80">
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="rounded-sm transition-colors hover:text-tone-yellow">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      {/* The name, large and outlined, sinking into the bottom edge. */}
      <div aria-hidden className="mx-auto max-w-7xl overflow-hidden px-4 sm:px-6 lg:px-8">
        <p className="translate-y-[22%] text-[21vw] leading-[0.8] font-bold tracking-[-0.06em] text-transparent select-none [-webkit-text-stroke:1px_rgb(255_255_255/13%)] lg:text-[15.5rem]">
          Closewise
        </p>
      </div>
    </footer>
  );
}
