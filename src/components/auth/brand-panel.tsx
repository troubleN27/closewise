import { AnimatedMark } from "@/components/brand/animated-mark";
import { Reveal } from "@/components/motion/reveal";

/**
 * Right half of the sign-in / sign-up screens on wide displays: only the "Steps" mark building
 * itself and the name beneath it, as large as the panel allows. The panel is a size container,
 * so the name scales with its width and height (`cqw` / `cqh`) and never overflows.
 */
export function BrandPanel() {
  return (
    <aside className="relative isolate hidden overflow-hidden rounded-[28px] bg-surface ring-1 ring-white/[0.07] [container-type:size] lg:grid lg:place-items-center">
      <div aria-hidden className="light-spot pointer-events-none absolute top-1/2 left-1/2 -z-10 size-[130cqmin] -translate-x-1/2 -translate-y-[58%] opacity-70" />
      {/* The name sets the width; the mark (cropped to its ink) spans exactly the same width. */}
      <div className="grid w-max justify-items-center text-[min(18cqw,15cqh)]">
        <AnimatedMark className="aspect-[85/75] h-auto w-full [contain:inline-size]" />
        <Reveal delay={0.9}>
          <p className="mt-[0.3em] leading-none font-bold tracking-[-0.06em]">Closewise</p>
        </Reveal>
      </div>
    </aside>
  );
}
