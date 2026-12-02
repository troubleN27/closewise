import { getTranslations } from "next-intl/server";
import { AnimatedMark } from "@/components/brand/animated-mark";
import { Reveal } from "@/components/motion/reveal";
import { TONE_FILL, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

/** The tone of each word: the stages of the pipeline, then the brand for the last one. */
const WORD_TONES: Tone[] = ["lemon", "azure", "orange", "electric", "brand"];

/**
 * Right half of the sign-in / sign-up screens on wide displays: the "Steps" mark, large, building
 * itself over a soft light, the name beneath it, and the five things Closewise keeps in order.
 */
export async function BrandPanel() {
  const [t, tFooter] = await Promise.all([getTranslations("marketing.cover"), getTranslations("marketing.footer")]);
  const words = t.raw("words") as string[];
  return (
    <aside className="relative isolate hidden overflow-hidden rounded-[28px] bg-surface ring-1 ring-white/[0.07] lg:flex lg:flex-col lg:items-center lg:justify-center lg:p-12">
      <div aria-hidden className="light-spot pointer-events-none absolute top-1/2 left-1/2 -z-10 size-[42rem] -translate-x-1/2 -translate-y-[60%] opacity-70" />
      {/* The name sets the width; the mark (cropped to its ink) spans exactly the same width. */}
      <div className="-mt-16 grid w-max justify-items-center text-center">
        <AnimatedMark className="aspect-[85/75] h-auto w-full [contain:inline-size]" />
        <Reveal delay={0.9}>
          <p className="mt-9 text-[clamp(3.5rem,6vw,6rem)] leading-none font-bold tracking-[-0.06em]">Closewise</p>
          <p className="mt-4 text-lg text-foreground/70">{tFooter("tagline")}</p>
        </Reveal>
      </div>
      <Reveal as="ul" delay={1.2} stagger={0.08} className="absolute inset-x-12 bottom-12 flex flex-wrap justify-center gap-2">
        {words.map((word, index) => (
          <li key={word} data-reveal="" className="flex items-center gap-2 rounded-full bg-white/[0.05] px-3.5 py-1.5 text-sm font-medium ring-1 ring-white/[0.08]">
            <span aria-hidden className={cn("size-2 rounded-full", TONE_FILL[WORD_TONES[index]])} />
            {word.replace(/\.$/, "")}
          </li>
        ))}
      </Reveal>
    </aside>
  );
}
