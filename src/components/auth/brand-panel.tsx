import { getTranslations } from "next-intl/server";
import { Reveal } from "@/components/motion/reveal";
import { TONE_FILL, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

/** The tone of each word: the stages of the pipeline, then the brand for the last one. */
const WORD_TONES: Array<Tone | "brand"> = ["lemon", "azure", "electric", "orange", "brand"];

/**
 * Right half of the sign-in / sign-up screens on wide displays: a typographic cover — the five
 * things Closewise keeps in order, set large over a soft light, and one line about the plans.
 */
export async function BrandPanel() {
  const t = await getTranslations("marketing.cover");
  const words = t.raw("words") as string[];
  return (
    <aside className="relative isolate hidden overflow-hidden rounded-[28px] bg-surface ring-1 ring-white/[0.07] lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-14">
      <div aria-hidden className="light-spot pointer-events-none absolute right-[-12rem] bottom-[-14rem] -z-10 size-[40rem] opacity-80" />
      <Reveal as="ul" stagger={0.09} className="grid gap-1">
        {words.map((word, index) => (
          <li
            key={word}
            data-reveal=""
            className="flex items-center gap-5 text-[clamp(3rem,5.4vw,5.5rem)] leading-[1.02] font-bold tracking-[-0.055em]"
          >
            <span
              aria-hidden
              className={cn("size-3 shrink-0 rounded-full xl:size-4", WORD_TONES[index] === "brand" ? "brand-fill" : TONE_FILL[WORD_TONES[index] as Tone])}
            />
            {word}
          </li>
        ))}
      </Reveal>
      <Reveal delay={0.5}>
        <p className="max-w-sm text-base leading-relaxed text-foreground/70">{t("note")}</p>
      </Reveal>
    </aside>
  );
}
