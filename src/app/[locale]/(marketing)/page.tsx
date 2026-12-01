import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRightIcon, CheckIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { toLocale, type Locale } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { PipelineStrip } from "@/components/marketing/pipeline-strip";
import { Screenshot, type ScreenshotName } from "@/components/marketing/screenshot";
import { TiltFrame } from "@/components/marketing/tilt-frame";
import { Reveal } from "@/components/motion/reveal";
import { SplitTitle } from "@/components/motion/split-title";
import { initials } from "@/lib/initials";
import { TONE_SOFT, TONE_TEXT, toneAt, toneOf } from "@/lib/neon";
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

/** Outline colors of the three step numbers: mint, ultraviolet, fuchsia. */
const STEP_STROKES = ["rgb(146 254 157 / 60%)", "rgb(138 107 255 / 75%)", "rgb(255 79 184 / 70%)"];

/** Faint square grid that fades out downwards — the backdrop of the hero and the closing call. */
const GRID =
  "pointer-events-none absolute inset-0 -z-10 [background-image:linear-gradient(rgb(255_255_255/3.5%)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/3.5%)_1px,transparent_1px)] [background-size:64px_64px] [mask-image:radial-gradient(70%_60%_at_50%_0%,black,transparent)]";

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
      <section className="relative isolate overflow-hidden">
        <div aria-hidden className={GRID} />
        <div className="mx-auto max-w-6xl px-4 pt-14 pb-16 sm:px-6 sm:pt-24 lg:pb-24">
          <div className="max-w-4xl">
            <SplitTitle
              text={t("hero.title")}
              className="text-[2.6rem] leading-[1.02] font-bold tracking-[-0.045em] text-balance sm:text-6xl lg:text-[5.25rem]"
            />
            <Reveal delay={0.45}>
              <p className="mt-7 max-w-2xl text-lg leading-relaxed text-pretty text-muted-foreground sm:text-xl">{t("hero.subtitle")}</p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Button asChild size="lg">
                  <Link href={start.href}>
                    {start.label}
                    <ArrowRightIcon aria-hidden data-icon="inline-end" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link href="/pricing">{t("hero.secondary")}</Link>
                </Button>
              </div>
              <p className="mt-5 text-sm text-muted-foreground">{t("hero.note")}</p>
            </Reveal>
          </div>

          <Reveal delay={0.7} className="mt-16 sm:mt-20">
            <PipelineStrip />
          </Reveal>
          <TiltFrame className="mt-5">
            <Screenshot locale={locale} name="deals" alt={t("hero.screenshotAlt")} priority sizes="(min-width: 1152px) 1104px, 100vw" />
          </TiltFrame>
        </div>
      </section>

      <section id="features" className="scroll-mt-20 border-t border-white/[0.06]">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <Reveal onScroll className="max-w-2xl">
            <h2 className="text-[2rem] leading-[1.08] font-bold tracking-[-0.035em] text-balance sm:text-5xl">{t("features.title")}</h2>
            <p className="mt-5 text-lg text-muted-foreground">{t("features.subtitle")}</p>
          </Reveal>
          <div className="mt-16 grid gap-20 sm:mt-24 sm:gap-32">
            {FEATURES.map(({ key, screenshot }, index) => (
              <FeatureRow
                key={key}
                locale={locale}
                index={index + 1}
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

      <section className="border-t border-white/[0.06]">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <h2 className="text-[2rem] font-bold tracking-[-0.035em] sm:text-5xl">{t("steps.title")}</h2>
          <Reveal as="ol" onScroll stagger={0.12} className="mt-12 grid gap-4 md:grid-cols-3">
            {(t.raw("steps.items") as Step[]).map((step, index) => (
              <li key={step.title} data-reveal="" className="relative isolate overflow-hidden rounded-3xl bg-surface p-7 ring-1 ring-white/[0.07]">
                <span
                  aria-hidden
                  className="block text-[5.5rem] leading-none font-bold tracking-[-0.06em] text-transparent tabular-nums [-webkit-text-stroke:1.5px_var(--step)]"
                  style={{ "--step": STEP_STROKES[index % STEP_STROKES.length] } as React.CSSProperties}
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-8 text-xl font-bold tracking-[-0.02em]">{step.title}</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">{step.text}</p>
                <span aria-hidden className="brand-fill absolute inset-x-7 bottom-0 h-px opacity-50" />
              </li>
            ))}
          </Reveal>
        </div>
      </section>

      <section className="border-t border-white/[0.06]">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <h2 className="text-[2rem] font-bold tracking-[-0.035em] sm:text-5xl">{t("testimonials.title")}</h2>
          <Reveal onScroll stagger={0.12} className="mt-12 grid gap-4 md:grid-cols-3">
            {(t.raw("testimonials.items") as Testimonial[]).map((item, index) => (
              <figure
                key={item.name}
                data-reveal=""
                className={cn(
                  "flex flex-col rounded-3xl bg-surface p-7 ring-1 ring-white/[0.07]",
                  index === 1 && "md:translate-y-8",
                )}
              >
                <blockquote className="flex-1 text-lg leading-relaxed text-pretty text-foreground/90">
                  <span aria-hidden className={cn("mr-1 text-2xl leading-none", TONE_TEXT[toneAt(index)])}>“</span>
                  {item.quote}
                </blockquote>
                <figcaption className="mt-8 flex items-center gap-3 border-t border-white/[0.06] pt-5 text-sm">
                  <span
                    aria-hidden
                    className={cn("flex size-10 shrink-0 items-center justify-center rounded-full border text-sm font-bold", TONE_SOFT[toneOf(item.name)])}
                  >
                    {initials(item.name)}
                  </span>
                  <span>
                    <span className="block font-semibold">{item.name}</span>
                    <span className="block text-muted-foreground">{item.role}</span>
                  </span>
                </figcaption>
              </figure>
            ))}
          </Reveal>
        </div>
      </section>

      <section className="px-4 pt-8 pb-20 sm:px-6 sm:pb-28">
        <Reveal
          onScroll
          className="relative isolate mx-auto flex max-w-6xl flex-col gap-8 overflow-hidden rounded-[32px] bg-surface px-6 py-14 ring-1 ring-white/[0.08] sm:px-14 sm:py-20 md:flex-row md:items-end md:justify-between"
        >
          <div aria-hidden className="glow-top pointer-events-none absolute inset-0 -z-10" style={{ backgroundSize: "100% 100%" }} />
          <div aria-hidden className={GRID} />
          <div className="max-w-xl">
            <h2 className="text-[2rem] leading-[1.05] font-bold tracking-[-0.035em] text-balance sm:text-5xl">{t("cta.title")}</h2>
            <p className="mt-4 text-lg text-muted-foreground">{t("cta.text")}</p>
          </div>
          <Button asChild size="lg" className="shrink-0">
            <Link href={start.href}>
              {start.label}
              <ArrowRightIcon aria-hidden data-icon="inline-end" />
            </Link>
          </Button>
        </Reveal>
      </section>
    </>
  );
}

function FeatureRow({
  locale,
  index,
  title,
  text,
  points,
  screenshot,
  alt,
  reversed,
}: {
  locale: Locale;
  index: number;
  title: string;
  text: string;
  points: string[];
  screenshot: ScreenshotName;
  alt: string;
  reversed: boolean;
}) {
  return (
    <article className="grid items-center gap-10 lg:grid-cols-[2fr_3fr] lg:gap-16">
      <Reveal onScroll className={cn(reversed && "lg:order-2")}>
        <p aria-hidden className={cn("flex items-center gap-3 text-sm font-semibold tabular-nums", TONE_TEXT[toneAt(index - 1)])}>
          {String(index).padStart(2, "0")}
          <span className="h-px w-10 bg-current opacity-70" />
        </p>
        <h3 className="mt-5 text-[1.75rem] leading-tight font-bold tracking-[-0.03em]">{title}</h3>
        <p className="mt-4 leading-relaxed text-muted-foreground">{text}</p>
        <ul className="mt-7 grid gap-3.5">
          {points.map((point) => (
            <li key={point} className="flex gap-3 text-sm">
              <span aria-hidden className="brand-fill mt-0.5 flex size-[1.125rem] shrink-0 items-center justify-center rounded-full text-black">
                <CheckIcon className="size-3" strokeWidth={3} />
              </span>
              {point}
            </li>
          ))}
        </ul>
      </Reveal>
      <Reveal onScroll delay={0.12} y={32}>
        <Screenshot locale={locale} name={screenshot} alt={alt} sizes="(min-width: 1024px) 640px, 100vw" />
      </Reveal>
    </article>
  );
}
