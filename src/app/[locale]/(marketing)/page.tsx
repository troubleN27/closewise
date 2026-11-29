import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRightIcon, KanbanSquareIcon, ListChecksIcon, UsersIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { toLocale } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/brand/logo";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { getSession } from "@/server/session";

const FEATURES = [
  { key: "pipeline", icon: KanbanSquareIcon },
  { key: "tasks", icon: ListChecksIcon },
  { key: "team", icon: UsersIcon },
] as const;

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  setRequestLocale(toLocale((await params).locale));
  const [t, tCommon, session] = await Promise.all([
    getTranslations("marketing"),
    getTranslations("common"),
    getSession(),
  ]);

  return (
    <div className="flex min-h-svh flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-4 py-4 sm:px-6">
        <Link href="/" aria-label="Closewise">
          <Logo />
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2">
          <LocaleSwitcher />
          {session ? (
            <Button asChild size="sm">
              <Link href="/app">{tCommon("openApp")}</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/sign-in">{tCommon("signIn")}</Link>
              </Button>
              <Button asChild size="sm" className="hidden sm:inline-flex">
                <Link href="/sign-up">{tCommon("startFree")}</Link>
              </Button>
            </>
          )}
        </nav>
      </header>

      <main className="flex-1">
        <section className="relative overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_60%_at_50%_0%,color-mix(in_oklab,var(--primary)_18%,transparent),transparent)]"
          />
          <div className="relative mx-auto max-w-4xl px-4 pt-16 pb-20 text-center sm:px-6 sm:pt-24">
            <p className="mb-5 inline-flex rounded-full border bg-background/70 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur">
              {t("hero.eyebrow")}
            </p>
            <h1 className="text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-6xl">
              {t("hero.title")}
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-base text-pretty text-muted-foreground sm:text-lg">
              {t("hero.subtitle")}
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button asChild size="lg" className="w-full sm:w-auto">
                <Link href={session ? "/app" : "/sign-up"}>
                  {session ? tCommon("openApp") : tCommon("startFree")}
                  <ArrowRightIcon />
                </Link>
              </Button>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">{t("hero.note")}</p>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-24 sm:grid-cols-3 sm:px-6">
          {FEATURES.map(({ key, icon: Icon }) => (
            <article key={key} className="rounded-xl border bg-card p-6">
              <Icon className="size-6 text-primary" aria-hidden />
              <h2 className="mt-4 font-semibold">{t(`features.${key}.title`)}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{t(`features.${key}.text`)}</p>
            </article>
          ))}
        </section>
      </main>

      <footer className="border-t py-6 text-center text-sm text-muted-foreground">
        {t("footer", { year: new Date().getFullYear() })}
      </footer>
    </div>
  );
}
