"use client";

import { useRef } from "react";
import { cn } from "@/lib/utils";
import { EASE_OUT, gsap, MOTION_OK, useGSAP } from "@/components/motion/gsap";

export type ShowcaseTone = "brand" | "azure" | "lemon" | "electric" | "orange";

/** The coloured studio light behind each screenshot, by tone (SPEC §10). */
const BACKDROP: Record<ShowcaseTone, string> = {
  brand:
    "radial-gradient(90% 70% at 12% 0%, rgb(146 254 157 / 30%), transparent 62%), radial-gradient(80% 80% at 100% 100%, rgb(0 201 255 / 32%), transparent 60%)",
  azure:
    "radial-gradient(90% 70% at 10% 0%, rgb(47 107 255 / 34%), transparent 62%), radial-gradient(70% 80% at 100% 100%, rgb(0 201 255 / 24%), transparent 62%)",
  lemon:
    "radial-gradient(90% 70% at 12% 0%, rgb(242 255 92 / 24%), transparent 60%), radial-gradient(70% 80% at 100% 100%, rgb(146 254 157 / 18%), transparent 62%)",
  electric:
    "radial-gradient(90% 70% at 10% 0%, rgb(91 123 255 / 36%), transparent 62%), radial-gradient(70% 80% at 100% 100%, rgb(31 47 208 / 30%), transparent 62%)",
  orange:
    "radial-gradient(90% 70% at 12% 0%, rgb(255 179 107 / 28%), transparent 60%), radial-gradient(70% 80% at 100% 100%, rgb(255 122 47 / 20%), transparent 62%)",
};

const NUMBER_FILL: Record<ShowcaseTone, string> = {
  brand: "brand-fill text-black",
  azure: "tone-fill-azure text-black",
  lemon: "tone-fill-lemon text-black",
  electric: "tone-fill-electric text-white",
  orange: "tone-fill-orange text-black",
};

/**
 * A screenshot shown like a product shot: on its own lit backdrop, with a placard (figure number,
 * name, caption) pinned to its edge. Inside a `<Scene>`, the parts enter in order.
 */
export function Showcase({
  tone,
  number,
  name,
  caption,
  placard = "left",
  children,
}: {
  tone: ShowcaseTone;
  number: number;
  name: string;
  caption: string;
  placard?: "left" | "right";
  children: React.ReactNode;
}) {
  return (
    <figure className="relative pb-12">
      <div
        data-scene="stage"
        data-reveal=""
        className="relative isolate overflow-hidden rounded-[2rem] bg-[#0c0e10] p-3 ring-1 ring-white/[0.09] sm:p-6 lg:p-10"
      >
        <div aria-hidden className="absolute inset-0 -z-10" style={{ background: BACKDROP[tone] }} />
        {/* A thin lit edge along the top, like light catching the rim of a stand. */}
        <div aria-hidden className="absolute inset-x-12 top-0 -z-10 h-px bg-[linear-gradient(90deg,transparent,rgb(255_255_255/45%),transparent)]" />
        <div
          data-scene="shot"
          data-reveal=""
          className="overflow-hidden rounded-xl shadow-[0_50px_90px_-40px_rgb(0_0_0/95%),0_0_0_1px_rgb(255_255_255/12%)] sm:rounded-2xl"
        >
          {children}
        </div>
      </div>
      <figcaption
        data-scene="placard"
        data-reveal=""
        className={cn(
          "absolute bottom-0 flex max-w-[min(32rem,calc(100%-2rem))] items-center gap-4 rounded-2xl bg-[#15181a] p-2.5 pr-5 shadow-[0_24px_50px_-20px_rgb(0_0_0/90%)] ring-1 ring-white/10",
          placard === "left" ? "left-4 sm:left-10" : "right-4 sm:right-10",
        )}
      >
        <span className={cn("grid size-12 shrink-0 place-items-center rounded-xl text-base font-bold tracking-[-0.02em] tabular-nums", NUMBER_FILL[tone])}>
          {String(number).padStart(2, "0")}
        </span>
        <span className="grid min-w-0 gap-0.5 text-sm leading-snug">
          <span className="font-semibold">{name}</span>
          <span className="text-muted-foreground">{caption}</span>
        </span>
      </figcaption>
    </figure>
  );
}

/**
 * Plays one chapter in order: the backdrop opens, the screenshot rises and settles from a tilt,
 * the placard slides in, then the description appears line by line (`data-scene="copy"`).
 * Starts on scroll, or at once with `immediate` (the hero). Static with reduced motion.
 */
export function Scene({ children, className, immediate = false }: { children: React.ReactNode; className?: string; immediate?: boolean }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const q = gsap.utils.selector(el);
        const tl = gsap.timeline({
          delay: immediate ? 0.35 : 0,
          scrollTrigger: immediate ? undefined : { trigger: el, start: "top 72%", once: true },
          defaults: { ease: EASE_OUT },
        });
        tl.fromTo(
          q('[data-scene="stage"]'),
          { autoAlpha: 0, clipPath: "inset(8% 6% 8% 6% round 32px)" },
          { autoAlpha: 1, clipPath: "inset(0% 0% 0% 0% round 32px)", duration: 1 },
        )
          .fromTo(
            q('[data-scene="shot"]'),
            { autoAlpha: 0, y: 70, rotateX: 12, transformPerspective: 1600, scale: 0.95, filter: "blur(8px)" },
            { autoAlpha: 1, y: 0, rotateX: 0, scale: 1, filter: "blur(0px)", duration: 1.2, clearProps: "filter,transform" },
            "-=0.7",
          )
          .fromTo(q('[data-scene="placard"]'), { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.6 }, "-=0.45")
          .fromTo(q('[data-scene="copy"]'), { autoAlpha: 0, y: 22 }, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.1 }, "-=0.25");
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <div ref={root} className={className}>
      {children}
    </div>
  );
}
