import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CheckIcon, QuoteIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { toLocale, type Locale } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { PipelineStrip } from "@/components/marketing/pipeline-strip";
import { Screenshot, type ScreenshotName } from "@/components/marketing/screenshot";
import { marketingMetadata } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { getSession } from "@/server/session";

const FEATURES = [
  { key: "pipeline", screenshot: "deal" },
  { key: "contacts", screenshot: "contacts" },
  { key: "tasks", screenshot: "tasks" },
  { key: "team", screenshot: "contact" },
  { key: "reports", screenshot: "dashboard" },
] as const satisfies ReadonlyArray<{ key: string; screenshot: ScreenshotName }>;

type Step = { title: string; text: string };
type Testimonial = { quote: string; name: string; role: string };

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const locale = toLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "metadata" });
  return marketingMetadata({ locale, path: "", title: t("title"), description: t("description"), absoluteTitle: true });
}

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const locale = toLocale((await params).locale);
  setRequestLocale(locale);
  const [t, tCommon, session] = await Promise.all([
    getTranslations("marketing"),
    getTranslations("common"),
    getSession(),
  ]);
  const start = session
    ? { href: "/app", label: tCommon("openApp") }
    : { href: "/sign-up", label: tCommon("startFree") };

  return (
    <>
      <section className="mx-auto max-w-6xl px-4 pt-12 pb-16 sm:px-6 sm:pt-20 lg:pb-24">
        <div className="max-w-3xl">
          <h1 className="text-[2.5rem] leading-[1.02] font-semibold tracking-[-0.035em] text-balance sm:text-6xl lg:text-7xl">
            {t("hero.title")}
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-pretty text-muted-foreground sm:text-xl">{t("hero.subtitle")}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button asChild className="h-11 px-5 text-base">
              <Link href={start.href}>{start.label}</Link>
            </Button>
            <Button asChild variant="outline" className="h-11 px-5 text-base">
              <Link href="/pricing">{t("hero.secondary")}</Link>
            </Button>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">{t("hero.note")}</p>
        </div>

        <div className="mt-14 sm:mt-16">
          <PipelineStrip />
          <Screenshot
            locale={locale}
            name="deals"
            alt={t("hero.screenshotAlt")}
            priority
            sizes="(min-width: 1152px) 1104px, 100vw"
            className="mt-4"
          />
        </div>
      </section>

      <section id="features" className="scroll-mt-20 border-t bg-muted/40">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{t("features.title")}</h2>
            <p className="mt-4 text-lg text-muted-foreground">{t("features.subtitle")}</p>
          </div>
          <div className="mt-14 grid gap-16 sm:mt-20 sm:gap-24">
            {FEATURES.map(({ key, screenshot }, index) => (
              <FeatureRow
                key={key}
                locale={locale}
                title={t(`features.${key}.title`)}
                text={t(`features.${key}.text`)}
                points={t.raw(`features.${key}.points`) as string[]}
                screenshot={screenshot}
                alt={t(`features.${key}.alt`)}
                reversed={index % 2 === 1}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t("steps.title")}</h2>
        <ol className="mt-10 grid gap-10 md:grid-cols-3 md:gap-8">
          {(t.raw("steps.items") as Step[]).map((step, index) => (
            <li key={step.title} className="border-t-2 border-primary pt-5">
              <span aria-hidden className="text-5xl font-semibold tracking-tight text-primary tabular-nums">
                {index + 1}
              </span>
              <h3 className="mt-3 text-lg font-semibold">{step.title}</h3>
              <p className="mt-2 text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-t">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t("testimonials.title")}</h2>
          <div className="mt-10 grid gap-10 md:grid-cols-3 md:gap-8">
            {(t.raw("testimonials.items") as Testimonial[]).map((item) => (
              <figure key={item.name} className="flex flex-col">
                <QuoteIcon aria-hidden className="size-7 text-primary" />
                <blockquote className="mt-4 flex-1 text-lg leading-relaxed text-pretty">{item.quote}</blockquote>
                <figcaption className="mt-6 text-sm">
                  <span className="font-semibold">{item.name}</span>
                  <span className="block text-muted-foreground">{item.role}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 sm:pb-24">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 rounded-2xl bg-primary px-6 py-12 text-primary-foreground sm:px-12 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{t("cta.title")}</h2>
            <p className="mt-3 text-primary-foreground/80">{t("cta.text")}</p>
          </div>
          <Button asChild variant="secondary" className="h-11 shrink-0 px-5 text-base">
            <Link href={start.href}>{start.label}</Link>
          </Button>
        </div>
      </section>
    </>
  );
}

function FeatureRow({
  locale,
  title,
  text,
  points,
  screenshot,
  alt,
  reversed,
}: {
  locale: Locale;
  title: string;
  text: string;
  points: string[];
  screenshot: ScreenshotName;
  alt: string;
  reversed: boolean;
}) {
  return (
    <article className="grid items-center gap-8 lg:grid-cols-[2fr_3fr] lg:gap-14">
      <div className={cn(reversed && "lg:order-2")}>
        <h3 className="text-2xl font-semibold tracking-tight">{title}</h3>
        <p className="mt-3 text-muted-foreground">{text}</p>
        <ul className="mt-6 grid gap-3">
          {points.map((point) => (
            <li key={point} className="flex gap-3 text-sm">
              <CheckIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
              {point}
            </li>
          ))}
        </ul>
      </div>
      <Screenshot locale={locale} name={screenshot} alt={alt} sizes="(min-width: 1024px) 640px, 100vw" />
    </article>
  );
}
