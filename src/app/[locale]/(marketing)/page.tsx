import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRightIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { toLocale, type Locale } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Screenshot, type ScreenshotName } from "@/components/marketing/screenshot";
import { CountUp } from "@/components/motion/count-up";
import { ImageReveal } from "@/components/motion/image-reveal";
import { Reveal } from "@/components/motion/reveal";
import { SplitTitle } from "@/components/motion/split-title";
import { marketingMetadata } from "@/lib/seo";
import { TONE_FILL, TONE_TEXT, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { getSession } from "@/server/session";

type Fact = { value: string; label: string };
type Chapter = { name: string; title: string; text: string; points: string[]; caption: string; alt: string };
type Quote = { quote: string; name: string; role: string };
type Step = { title: string; text: string };

/** Each chapter: its screenshot and its tone from the palette (SPEC §10). */
const CHAPTERS: ReadonlyArray<{ shot: ScreenshotName; tone: Tone }> = [
  { shot: "deal-content", tone: "azure" },
  { shot: "contacts-content", tone: "lemon" },
  { shot: "tasks-content", tone: "electric" },
  { shot: "members-content", tone: "orange" },
  { shot: "dashboard-content", tone: "azure" },
];

/** A pull quote follows these chapters (0-based). */
const QUOTE_AFTER = [0, 2, 4];

const FACT_TONES: Tone[] = ["lemon", "azure", "electric", "orange"];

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
  const facts = t.raw("facts.items") as Fact[];
  const chapters = t.raw("chapters.items") as Chapter[];
  const quotes = t.raw("quotes.items") as Quote[];
  const steps = t.raw("steps.items") as Step[];

  return (
    <>
      {/* Hero: the headline as the cover, the board as the first figure. */}
      <section className="relative isolate">
        <div aria-hidden className="light-spot pointer-events-none absolute top-[-14rem] right-[-10rem] -z-10 size-[46rem] opacity-80" />
        <div className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 sm:pt-24 lg:px-8">
          <Reveal>
            <p className="caps-label text-foreground/70">{t("hero.kicker")}</p>
          </Reveal>
          <SplitTitle
            text={t("hero.title")}
            className="mt-6 max-w-[19ch] text-[3rem] leading-[0.95] font-bold tracking-[-0.055em] sm:text-[5.25rem] lg:text-[7rem]"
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
                <Button asChild variant="ghost" size="lg" className="text-foreground">
                  <Link href="/pricing">{t("hero.secondary")}</Link>
                </Button>
              </div>
              <p className="mt-4 text-sm text-muted-foreground">{t("hero.note")}</p>
            </Reveal>
          </div>
        </div>
        <figure className="mx-auto mt-16 max-w-7xl px-4 sm:mt-20 sm:px-6 lg:px-8">
          <Reveal delay={0.55} y={48}>
            <div className="overflow-hidden rounded-[1.75rem] shadow-[0_60px_120px_-50px_rgb(0_201_255/45%)] ring-1 ring-white/10 lg:-mr-24">
              <Screenshot locale={locale} name="deals" alt={t("hero.alt")} priority sizes="(min-width: 1280px) 1300px, 100vw" />
            </div>
          </Reveal>
          <Caption number={1} text={t("hero.caption")} />
        </figure>
      </section>

      {/* Facts: real numbers about the product, set large. */}
      <section className="mx-auto max-w-7xl px-4 pt-24 pb-8 sm:px-6 sm:pt-32 lg:px-8">
        <Reveal as="ul" onScroll stagger={0.1} className="grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
          {facts.map((fact, index) => {
            const numeric = /^\d+$/.test(fact.value);
            return (
              <li key={fact.label} data-reveal="">
                <span className={cn("block leading-none font-bold tracking-[-0.06em] whitespace-nowrap tabular-nums", numeric ? "text-[4.5rem] sm:text-[5.5rem]" : "text-[3rem] sm:text-[3.75rem] lg:pt-6")}>
                  {numeric ? <CountUp value={Number(fact.value)} /> : fact.value}
                </span>
                <span className="mt-4 flex items-start gap-2.5 text-base leading-snug text-foreground/75">
                  <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", TONE_FILL[FACT_TONES[index]])} />
                  {fact.label}
                </span>
              </li>
            );
          })}
        </Reveal>
      </section>

      {/* Chapters: one spread per part of the product, pull quotes between them. */}
      <div id="features" className="scroll-mt-24">
        {chapters.map((chapter, index) => (
          <div key={chapter.name}>
            <ChapterSpread locale={locale} index={index} chapter={chapter} figure={index + 2} />
            {QUOTE_AFTER.includes(index) ? (
              <PullQuote quote={quotes[QUOTE_AFTER.indexOf(index)]} tone={CHAPTERS[index + 1]?.tone ?? "lemon"} shift={QUOTE_AFTER.indexOf(index) % 2 === 1} />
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
              <span className={cn("text-6xl leading-none font-bold tracking-[-0.05em] tabular-nums", TONE_TEXT[FACT_TONES[index]])}>{index + 1}</span>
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

/** Figure caption in the margin style of a magazine: figure number, then the line. */
function Caption({ number, text, className }: { number: number; text: string; className?: string }) {
  return (
    <figcaption className={cn("mt-4 flex max-w-xl gap-3 text-sm text-muted-foreground", className)}>
      <span className="shrink-0 font-semibold text-foreground/80 tabular-nums">{String(number).padStart(2, "0")}</span>
      {text}
    </figcaption>
  );
}

/** One chapter: name and huge title, then the screenshot and the text side by side (alternating). */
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
      <div className="mt-12 grid items-start gap-10 lg:mt-16 lg:grid-cols-12 lg:gap-12">
        <figure className={cn("lg:col-span-8", flip ? "lg:order-2 lg:col-start-5 lg:-mr-16" : "lg:-ml-16")}>
          <ImageReveal className="ring-1 ring-white/10 [mask-image:linear-gradient(180deg,black_80%,transparent)]">
            {/* Long pages fade out at the bottom instead of ending on a cut row. */}
            <Screenshot
              locale={locale}
              name={shot}
              alt={chapter.alt}
              sizes="(min-width: 1280px) 900px, 100vw"
              className="[mask-image:linear-gradient(180deg,black_72%,transparent)]"
            />
          </ImageReveal>
          <Caption number={figure} text={chapter.caption} />
        </figure>
        <Reveal onScroll delay={0.15} className={cn("lg:col-span-4 lg:pt-10", flip && "lg:order-1")}>
          <p className="text-lg leading-relaxed text-foreground/80">{chapter.text}</p>
          <ul className="mt-8 grid gap-4">
            {chapter.points.map((point) => (
              <li key={point} className="flex gap-3 text-[0.9375rem] leading-snug">
                <span aria-hidden className={cn("mt-[0.45rem] h-0.5 w-4 shrink-0 rounded-full", TONE_FILL[tone])} />
                {point}
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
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
