import type { Metadata } from "next";
import { GuestStartButton, GuestStartCaption } from "@/components/guest/guest-start-button";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRightIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { toLocale, type Locale } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Screenshot, type ScreenshotName } from "@/components/marketing/screenshot";
import { Scene, Showcase, type ShowcaseTone } from "@/components/marketing/showcase";
import { StepsChart } from "@/components/marketing/steps-chart";
import { Reveal } from "@/components/motion/reveal";
import { SplitTitle } from "@/components/motion/split-title";
import { buildDefaultPipeline } from "@/lib/default-pipeline";
import { marketingMetadata } from "@/lib/seo";
import { TONE_FILL, TONE_TEXT, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { getSession } from "@/server/session";

type Chapter = { name: string; title: string; text: string; points: string[]; caption: string; alt: string };
type Quote = { quote: string; name: string; role: string };
type Step = { title: string; text: string };

/** Each chapter: its screenshot and its tone from the palette (SPEC §10). */
const CHAPTERS: ReadonlyArray<{ shot: ScreenshotName; tone: Tone }> = [
  { shot: "deal-content", tone: "yellow" },
  { shot: "contacts-content", tone: "blue" },
  { shot: "tasks-content", tone: "red" },
  { shot: "members-content", tone: "purple" },
  { shot: "dashboard-content", tone: "brand" },
];

/** A pull quote follows these chapters (0-based). */
const QUOTE_AFTER = [0, 2, 4];

const STEP_TONES: Tone[] = ["yellow", "blue", "red"];

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const locale = toLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "metadata" });
  return marketingMetadata({ locale, path: "", title: t("title"), description: t("description"), absoluteTitle: true });
}

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const locale = toLocale((await params).locale);
  setRequestLocale(locale);
  const [t, tCommon, session] = await Promise.all([getTranslations("marketing"), getTranslations("common"), getSession()]);
  const start = session ? { href: "/app", label: tCommon("openApp") } : { href: "/sign-up", label: tCommon("startFree") };
  const chapters = t.raw("chapters.items") as Chapter[];
  const quotes = t.raw("quotes.items") as Quote[];
  const steps = t.raw("steps.items") as Step[];
  const pipeline = buildDefaultPipeline(locale);

  return (
    <>
      {/* Hero: the headline as the cover, the board as the first figure. */}
      <section className="relative isolate">
        <div aria-hidden className="light-spot pointer-events-none absolute top-[-14rem] right-[-10rem] -z-10 size-[46rem] opacity-70" />
        <div className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 sm:pt-24 lg:px-8">
          <SplitTitle
            text={t("hero.title")}
            className="max-w-[19ch] text-[3rem] leading-[0.95] font-bold tracking-[-0.055em] sm:text-[5.25rem] lg:text-[7rem]"
          />
          <div className="mt-10 grid gap-8 lg:mt-14 lg:grid-cols-12">
            <Reveal delay={0.4} className="lg:col-span-5 lg:col-start-7">
              <p className="text-xl leading-relaxed text-pretty text-foreground/80 sm:text-2xl sm:leading-snug">{t("hero.lead")}</p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Button asChild size="lg">
                  <Link href={start.href}>
                    {start.label}
                    <ArrowRightIcon aria-hidden data-icon="inline-end" />
                  </Link>
                </Button>
                {session ? null : <GuestStartButton />}
                <Button asChild variant="ghost" size="lg" className="text-foreground">
                  <Link href="/pricing">{t("hero.secondary")}</Link>
                </Button>
              </div>
              <p className="mt-4 text-sm text-muted-foreground">{t("hero.note")}</p>
              {session ? null : <GuestStartCaption className="mt-1" />}
            </Reveal>
          </div>
        </div>
        <Scene immediate className="mx-auto mt-16 max-w-7xl px-4 sm:mt-20 sm:px-6 lg:px-8">
          <Showcase tone="brand" number={1} name={pipeline.name} caption={t("hero.caption")}>
            <Screenshot locale={locale} name="deals" alt={t("hero.alt")} priority sizes="(min-width: 1280px) 1200px, 100vw" />
          </Showcase>
        </Scene>
      </section>

      {/* "Steps": the default pipeline as an infographic, shaped like the logo. */}
      <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6 sm:py-32 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-end">
          <Reveal onScroll className="lg:col-span-4">
            <h2 className="text-[2.5rem] leading-[1] font-bold tracking-[-0.045em] text-balance sm:text-6xl">{t("stats.title")}</h2>
            <p className="mt-6 text-lg leading-relaxed text-foreground/75">{t("stats.text")}</p>
          </Reveal>
          <div className="lg:col-span-8">
            <StepsChart
              stages={pipeline.stages.map((stage) => ({ name: stage.name, probability: stage.probability }))}
              won={t("stats.won")}
              probabilityLabel={t("stats.probability")}
            />
          </div>
        </div>
      </section>

      {/* Chapters: one spread per part of the product, pull quotes between them. */}
      <div id="features" className="scroll-mt-24">
        {chapters.map((chapter, index) => (
          <div key={chapter.name}>
            <ChapterSpread locale={locale} index={index} chapter={chapter} figure={index + 2} />
            {QUOTE_AFTER.includes(index) ? (
              <PullQuote quote={quotes[QUOTE_AFTER.indexOf(index)]} tone={CHAPTERS[index + 1]?.tone ?? "yellow"} shift={QUOTE_AFTER.indexOf(index) % 2 === 1} />
            ) : null}
          </div>
        ))}
      </div>

      {/* Three steps to start: a real sequence, so numbered. */}
      <section className="mx-auto grid max-w-7xl gap-12 px-4 py-24 sm:px-6 sm:py-32 lg:grid-cols-12 lg:px-8">
        <Reveal onScroll className="lg:col-span-4">
          <h2 className="text-[2.5rem] leading-[1] font-bold tracking-[-0.045em] text-balance sm:text-6xl">{t("steps.title")}</h2>
        </Reveal>
        <Reveal as="ol" onScroll stagger={0.12} className="grid gap-10 sm:grid-cols-3 lg:col-span-8 lg:gap-8">
          {steps.map((step, index) => (
            <li key={step.title} data-reveal="" className="flex flex-col">
              <span className={cn("text-6xl leading-none font-bold tracking-[-0.05em] tabular-nums", TONE_TEXT[STEP_TONES[index]])}>{index + 1}</span>
              <h3 className="mt-6 text-xl font-bold tracking-[-0.02em]">{step.title}</h3>
              <p className="mt-2 leading-relaxed text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </Reveal>
      </section>

      {/* Final call, with the second (and last) light spot. */}
      <section className="relative isolate overflow-hidden">
        <div aria-hidden className="light-spot pointer-events-none absolute bottom-[-18rem] left-1/2 -z-10 size-[52rem] -translate-x-1/2 opacity-90" />
        <div className="mx-auto max-w-7xl px-4 pt-24 pb-28 text-center sm:px-6 sm:pt-32 sm:pb-40 lg:px-8">
          <SplitTitle
            as="h2"
            text={t("final.title")}
            className="mx-auto max-w-[14ch] text-[3rem] leading-[0.95] font-bold tracking-[-0.055em] sm:text-[5.5rem] lg:text-[7rem]"
          />
          <Reveal onScroll delay={0.2}>
            <p className="mx-auto mt-8 max-w-xl text-lg text-foreground/75">{t("final.text")}</p>
            <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link href={start.href}>
                  {start.label}
                  <ArrowRightIcon aria-hidden data-icon="inline-end" />
                </Link>
              </Button>
              <Button asChild variant="ghost" size="lg" className="text-foreground">
                <Link href="/pricing">{t("final.compare")}</Link>
              </Button>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}

/**
 * One chapter: the name and the title, then the screenshot on its lit backdrop, then the
 * description — played in that order as the chapter scrolls into view.
 */
function ChapterSpread({ locale, index, chapter, figure }: { locale: Locale; index: number; chapter: Chapter; figure: number }) {
  const { shot, tone } = CHAPTERS[index];
  const flip = index % 2 === 1;
  return (
    <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
      <Reveal onScroll className={cn("max-w-4xl", flip && "lg:ml-auto lg:text-right")}>
        <p className={cn("flex items-center gap-2.5 text-sm font-semibold", flip && "lg:justify-end")}>
          <span aria-hidden className={cn("size-2.5 rounded-full", TONE_FILL[tone])} />
          <span className={TONE_TEXT[tone]}>{chapter.name}</span>
        </p>
        <h2 className="mt-5 text-[2.5rem] leading-[0.98] font-bold tracking-[-0.05em] text-balance sm:text-6xl lg:text-[5.25rem]">
          {chapter.title}
        </h2>
      </Reveal>
      <Scene className="mt-12 lg:mt-16">
        <Showcase tone={tone as ShowcaseTone} number={figure} name={chapter.name} caption={chapter.caption} placard={flip ? "right" : "left"}>
          {/* Long pages melt into the backdrop instead of ending on a cut row. */}
          <Screenshot
            locale={locale}
            name={shot}
            alt={chapter.alt}
            sizes="(min-width: 1280px) 1150px, 100vw"
            className="[mask-image:linear-gradient(180deg,black_80%,transparent)]"
          />
        </Showcase>
        <div className="mt-12 grid gap-8 lg:mt-14 lg:grid-cols-12">
          <p data-scene="copy" data-reveal="" className={cn("text-xl leading-relaxed text-foreground/80 lg:col-span-6", flip && "lg:col-start-7 lg:row-start-1")}>
            {chapter.text}
          </p>
          <ul className={cn("grid content-start gap-4 lg:col-span-5", flip ? "lg:col-start-1 lg:row-start-1" : "lg:col-start-8")}>
            {chapter.points.map((point) => (
              <li key={point} data-scene="copy" data-reveal="" className="flex gap-3 text-[0.9375rem] leading-snug">
                <span aria-hidden className={cn("mt-[0.45rem] h-0.5 w-4 shrink-0 rounded-full", TONE_FILL[tone])} />
                {point}
              </li>
            ))}
          </ul>
        </div>
      </Scene>
    </section>
  );
}

/** A testimonial set as a pull quote between chapters. */
function PullQuote({ quote, tone, shift }: { quote: Quote; tone: Tone; shift: boolean }) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
      <Reveal onScroll as="div" className={cn("max-w-4xl", shift && "lg:ml-[20%]")}>
        <figure>
          <span aria-hidden className={cn("block h-12 text-[6rem] leading-none font-bold", TONE_TEXT[tone])}>
            “
          </span>
          <blockquote className="mt-2 text-[1.75rem] leading-[1.2] font-medium tracking-[-0.025em] text-balance sm:text-[2.75rem]">
            {quote.quote}
          </blockquote>
          <figcaption className="mt-8 text-sm">
            <span className="font-semibold">{quote.name}</span>
            <span className="text-muted-foreground"> — {quote.role}</span>
          </figcaption>
        </figure>
      </Reveal>
    </section>
  );
}
