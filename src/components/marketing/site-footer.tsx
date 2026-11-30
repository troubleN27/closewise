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
    <footer className="border-t">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-[1fr_auto_auto] sm:gap-16 sm:px-6">
        <div>
          <Logo />
          <p className="mt-3 text-sm text-muted-foreground">{t("tagline")}</p>
          <p className="mt-6 text-sm text-muted-foreground">{t("rights", { year: new Date().getFullYear() })}</p>
        </div>
        {groups.map((group) => (
          <nav key={group.title} aria-label={group.title}>
            <h2 className="text-sm font-semibold">{group.title}</h2>
            <ul className="mt-3 grid gap-2 text-sm text-muted-foreground">
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="rounded-sm hover:text-foreground">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
    </footer>
  );
}
