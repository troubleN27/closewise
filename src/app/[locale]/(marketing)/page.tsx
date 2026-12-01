import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowDownIcon, ArrowRightIcon, CheckIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { toLocale, type Locale } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { MiniBoard } from "@/components/marketing/mini-board";
import { Scene, type SceneName } from "@/components/marketing/scene";
import { StoryRail } from "@/components/marketing/story-rail";
import { Reveal } from "@/components/motion/reveal";
import { SplitTitle } from "@/components/motion/split-title";
import { initials } from "@/lib/initials";
import { marketingMetadata } from "@/lib/seo";
import { TONE_FILL, TONE_TEXT, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { getSession } from "@/server/session";

type Stage = { name: string; title: string; text: string; points: string[]; alt: string };
type Note = { quote: string; name: string; role: string; time: string; female: boolean };

/** Each pipeline stage: its tone, its fill and its staged scene (SPEC §10). */
const STAGES: ReadonlyArray<{ tone: Tone; fill: string; scene: SceneName }> = [
  { tone: "lemon", fill: "tone-fill-lemon", scene: "contacts" },
  { tone: "azure", fill: "tone-fill-azure", scene: "contact" },
  { tone: "electric", fill: "tone-fill-electric", scene: "tasks" },
  { tone: "orange", fill: "tone-fill-orange", scene: "team" },
  { tone: "azure", fill: "brand-fill", scene: "dashboard" },
];

/** Five faint vertical lanes behind the hero, like the columns of a board. */
const LANES = 5;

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
  const stages = t.raw("story.stages") as Stage[];
  const notes = t.raw("feed.items") as Note[];

  return (
    <>
      {/* Hero: the deal we are going to follow. */}
      <section className="relative isolate overflow-hidden">
        <div aria-hidden className="absolute inset-0 -z-10 mx-auto grid max-w-6xl grid-cols-5 px-4 sm:px-6">
          {Array.from({ length: LANES }, (_, i) => (
            <span key={i} className="border-l border-white/[0.04] [mask-image:linear-gradient(180deg,black,transparent_75%)] last:border-r" />
          ))}
        </div>
        <div className="mx-auto max-w-6xl px-4 pt-14 pb-10 sm:px-6 sm:pt-20">
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-full bg-surface-2/80 py-1 pr-3 pl-1 text-xs font-medium text-foreground/85 ring-1 ring-white/10">
              <span className="brand-fill rounded-full px-2 py-0.5 text-[0.6875rem] font-bold text-black">CRM</span>
              {t("hero.eyebrow")}
            </span>
          </Reveal>
          <SplitTitle
            text={t("hero.title")}
            className="mt-6 max-w-5xl text-[2.75rem] leading-[0.98] font-bold tracking-[-0.05em] text-balance sm:text-7xl lg:text-[6.25rem]"
          />
          <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <Reveal delay={0.4}>
              <p className="max-w-xl text-lg leading-relaxed text-pretty text-muted-foreground sm:text-xl">{t("hero.subtitle")}</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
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
              <p className="mt-4 text-sm text-muted-foreground">{t("hero.note")}</p>
            </Reveal>
            {/* The ticket of the deal followed down the page. */}
            <Reveal delay={0.6} className="w-full max-w-xs justify-self-start lg:justify-self-end">
              <a
                href="#story"
                className="group block rotate-[-2deg] rounded-2xl bg-surface-2 p-4 shadow-[0_30px_60px_-30px_rgb(0_0_0/90%),0_0_0_1px_rgb(255_255_255/8%)] transition-transform duration-300 outline-none hover:rotate-0 focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="caps-label">{stages[0].name}</span>
                  <span className="tone-fill-lemon h-1.5 w-10 rounded-full" />
                </span>
                <span className="mt-2 block text-[0.9375rem] leading-snug font-semibold">{t("hero.deal")}</span>
                <span className="mt-1 block text-xl font-bold tabular-nums">{t("hero.dealAmount")}</span>
                <span className="mt-3 flex items-center gap-1.5 border-t border-white/[0.06] pt-3 text-xs text-muted-foreground transition-colors group-hover:text-foreground">
                  <ArrowDownIcon className="size-3.5 transition-transform duration-300 group-hover:translate-y-0.5" aria-hidden />
                  {t("hero.scroll")}
                </span>
              </a>
            </Reveal>
          </div>
        </div>
        <Reveal delay={0.5} y={40} className="mx-auto -mt-6 max-w-7xl px-0 pb-16 sm:px-4 lg:pb-20">
          <Scene locale={locale} name="hero" alt={t("hero.sceneAlt")} priority sizes="(min-width: 1280px) 1280px, 100vw" />
        </Reveal>
      </section>

      {/* Try it: a playable mini board. */}
      <section id="features" className="scroll-mt-20 border-t border-white/[0.06]">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] lg:gap-12">
          <Reveal onScroll>
            <span className="caps-label text-tone-lemon">{t("try.kicker")}</span>
            <h2 className="mt-4 text-[2rem] leading-[1.05] font-bold tracking-[-0.035em] text-balance sm:text-5xl">{t("try.title")}</h2>
            <p className="mt-5 leading-relaxed text-muted-foreground">{t("try.text")}</p>
          </Reveal>
          <Reveal onScroll delay={0.1} className="min-w-0">
            <MiniBoard />
          </Reveal>
        </div>
      </section>

      {/* The story: one deal through five stages. */}
      <section id="story" className="scroll-mt-16 border-t border-white/[0.06]">
        <div className="mx-auto max-w-6xl px-4 pt-20 sm:px-6 sm:pt-28">
          <Reveal onScroll className="max-w-3xl">
            <h2 className="text-[2.25rem] leading-[1.02] font-bold tracking-[-0.045em] text-balance sm:text-6xl">{t("story.title")}</h2>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted-foreground">{t("story.text")}</p>
          </Reveal>
        </div>
        <div className="mt-12">
          <StoryRail
              stages={stages.map((stage, index) => ({ name: stage.name, fill: STAGES[index].fill }))}
              won={t("won.stage")}
              deal={t("hero.deal")}
              amount={t("hero.dealAmount")}
              progressLabel={[...stages.map((_, index) => t("story.progress", { n: index + 1 })), t("won.stage")]}
          />
          <div className="mx-auto grid max-w-6xl gap-24 px-4 pt-16 pb-10 sm:gap-32 sm:px-6">
            {stages.map((stage, index) => (
              <StagePanel key={stage.name} locale={locale} index={index} stage={stage} progress={t("story.progress", { n: index + 1 })} />
            ))}
          </div>
        </div>
      </section>

      {/* Notes in the feed: testimonials shown as activity. */}
      <section className="border-t border-white/[0.06]">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
          <Reveal onScroll>
            <span className="caps-label">{t("feed.label")}</span>
            <h2 className="mt-4 text-[2rem] leading-[1.05] font-bold tracking-[-0.035em] text-balance sm:text-5xl">{t("feed.title")}</h2>
            <p className="mt-5 leading-relaxed text-muted-foreground">{t("feed.text")}</p>
          </Reveal>
          <Reveal as="ol" onScroll stagger={0.14} className="relative grid gap-8 border-l border-white/[0.08] pl-8 sm:pl-10">
            {notes.map((note, index) => {
              const tone = (["azure", "lemon", "electric"] as const)[index % 3];
              return (
                <li key={note.name} data-reveal="" className="relative">
                  <span
                    aria-hidden
                    className={cn("absolute top-3.5 -left-[2.4rem] size-3 rounded-full ring-4 ring-background sm:-left-[2.9rem]", TONE_FILL[tone])}
                  />
                  <div className="flex flex-wrap items-center gap-3">
                    <span className={cn("grid size-10 place-items-center rounded-full text-sm font-bold", TONE_FILL[tone])} aria-hidden>
                      {initials(note.name)}
                    </span>
                    <p className="text-sm">
                      <b className="font-semibold">{note.name}</b>{" "}
                      <span className="text-muted-foreground">{note.female ? t("feed.action") : t("feed.actionMale")}</span>
                      <span className="block text-xs text-muted-foreground">
                        {note.role} · {note.time}
                      </span>
                    </p>
                  </div>
                  <blockquote
                    className={cn(
                      "mt-4 rounded-2xl rounded-tl-md bg-surface p-5 text-lg leading-relaxed text-pretty ring-1 ring-white/[0.07] sm:p-6",
                      index === 1 && "sm:ml-10",
                    )}
                  >
                    {note.quote}
                  </blockquote>
                </li>
              );
            })}
          </Reveal>
        </div>
      </section>

      {/* Won: the deal closes, the visitor starts. */}
      <section className="px-2 pb-16 sm:px-4 sm:pb-24">
        <Reveal onScroll className="brand-fill relative isolate mx-auto max-w-6xl overflow-hidden rounded-[2rem] text-black sm:rounded-[2.5rem]">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10 [background-image:linear-gradient(rgb(0_0_0/7%)_1px,transparent_1px),linear-gradient(90deg,rgb(0_0_0/7%)_1px,transparent_1px)] [background-size:56px_56px]"
          />
          <div className="grid gap-10 px-6 py-14 sm:px-14 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-center">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-black px-3.5 py-1.5 text-sm font-bold text-[#92fe9d]">
                <CheckIcon className="size-4" aria-hidden />
                {t("won.stage")}
              </span>
              <h2 className="mt-6 text-[2.25rem] leading-[1.02] font-bold tracking-[-0.045em] text-balance sm:text-6xl">{t("won.title")}</h2>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-black/70">{t("won.text")}</p>
              <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
                <Button asChild size="lg" className="bg-black [background-image:none] text-white shadow-none hover:bg-black/85">
                  <Link href={start.href}>
                    {start.label}
                    <ArrowRightIcon aria-hidden data-icon="inline-end" />
                  </Link>
                </Button>
                <Link href="/pricing" className="rounded-md text-sm font-semibold underline decoration-black/30 underline-offset-4 hover:decoration-black">
                  {t("won.compare")}
                </Link>
              </div>
            </div>
            <div className="grid gap-3">
              <ol className="grid gap-2">
                {(t.raw("won.steps") as string[]).map((step, index) => (
                  <li key={step} className="flex items-center gap-3 rounded-2xl bg-black/[0.08] px-4 py-3 text-sm font-semibold">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-black text-xs font-bold text-white tabular-nums">{index + 1}</span>
                    {step}
                  </li>
                ))}
              </ol>
              <p className="px-1 text-sm text-black/70">
                {t("won.free")}
                <br />
                {t("won.pro")}
              </p>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}

/** One stage of the story; each stage draws its points in its own way. */
function StagePanel({ locale, index, stage, progress }: { locale: Locale; index: number; stage: Stage; progress: string }) {
  const { tone, fill, scene } = STAGES[index];
  return (
    <article data-story-stage={index} className="relative grid scroll-mt-24 gap-8">
      <Reveal onScroll className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <span className={cn("rounded-full px-3 py-1 text-xs font-bold", fill, tone === "electric" ? "text-white" : "text-black")}>{stage.name}</span>
            <span className="caps-label">{progress}</span>
          </div>
          <h3 className="mt-5 text-[1.875rem] leading-[1.08] font-bold tracking-[-0.035em] text-balance sm:text-[2.5rem]">{stage.title}</h3>
          <p className="mt-4 leading-relaxed text-muted-foreground">{stage.text}</p>
        </div>
        <StagePoints index={index} tone={tone} points={stage.points} />
      </Reveal>
      <Reveal onScroll y={36} className="relative -mx-4 sm:-mx-6 lg:-mx-12">
        <span aria-hidden className={cn("absolute inset-x-[20%] bottom-[8%] -z-10 h-24 rounded-full opacity-30 blur-3xl", fill)} />
        <Scene locale={locale} name={scene} alt={stage.alt} sizes="(min-width: 1152px) 1240px, 100vw" />
      </Reveal>
    </article>
  );
}

function StagePoints({ index, tone, points }: { index: number; tone: Tone; points: string[] }) {
  // Stage 1: tags; 2: a mini timeline; 3: a checklist; 4: numbered roles; 5: gradient-marked rows.
  if (index === 0) {
    return (
      <ul className="flex flex-wrap content-start gap-2 lg:pt-12">
        {points.map((point, i) => (
          <li key={point} className={cn("rounded-full border px-4 py-2 text-sm", ["tone-chip-lemon", "tone-chip-azure", "tone-chip-electric"][i % 3])}>
            {point}
          </li>
        ))}
      </ul>
    );
  }
  if (index === 1) {
    return (
      <ol className="relative grid content-start gap-4 border-l border-white/[0.08] pl-6 lg:mt-12">
        {points.map((point) => (
          <li key={point} className="relative text-sm">
            <span aria-hidden className="tone-fill-azure absolute top-1.5 -left-[1.85rem] size-2.5 rounded-full ring-4 ring-background" />
            {point}
          </li>
        ))}
      </ol>
    );
  }
  if (index === 2) {
    return (
      <ul className="grid content-start gap-2 lg:mt-12">
        {points.map((point) => (
          <li key={point} className="flex items-center gap-3 rounded-xl bg-surface px-4 py-3 text-sm ring-1 ring-white/[0.06]">
            <span aria-hidden className="tone-fill-electric grid size-5 shrink-0 place-items-center rounded-md">
              <CheckIcon className="size-3.5 text-white" strokeWidth={3} />
            </span>
            {point}
          </li>
        ))}
      </ul>
    );
  }
  if (index === 3) {
    return (
      <ol className="grid content-start gap-3 lg:mt-12">
        {points.map((point, i) => (
          <li key={point} className="flex items-baseline gap-3 text-sm">
            <span className={cn("text-3xl leading-none font-bold tabular-nums", TONE_TEXT[tone])}>{i + 1}</span>
            {point}
          </li>
        ))}
      </ol>
    );
  }
  return (
    <ul className="grid content-start divide-y divide-white/[0.06] rounded-2xl bg-surface ring-1 ring-white/[0.07] lg:mt-12">
      {points.map((point) => (
        <li key={point} className="flex items-center gap-3 px-4 py-3 text-sm">
          <span aria-hidden className="brand-fill h-6 w-1 shrink-0 rounded-full" />
          {point}
        </li>
      ))}
    </ul>
  );
}
