"use client";

import { useRef } from "react";
import { CheckIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { EASE_OUT, gsap, MOTION_OK, useGSAP } from "@/components/motion/gsap";

type Stage = { name: string; probability: number };

/** Stage order of the tones: Lemon, Azure, Orange, Electric, then the brand (SPEC §10). */
const FILLS = ["tone-fill-lemon", "tone-fill-azure", "tone-fill-orange", "tone-fill-electric", "brand-fill"];

/**
 * "Steps": the default pipeline every workspace starts with, drawn like the Closewise mark —
 * columns rise to each stage's win probability and end in a check. Real values, not decoration.
 * On scroll the columns grow one by one and the percentages count up.
 */
export function StepsChart({ stages, won, probabilityLabel }: { stages: Stage[]; won: string; probabilityLabel: string }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const q = gsap.utils.selector(el);
        const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: "top 75%", once: true }, defaults: { ease: EASE_OUT } });
        tl.fromTo(q("[data-col]"), { scaleY: 0 }, { scaleY: 1, duration: 0.9, stagger: 0.12, transformOrigin: "bottom" })
          .fromTo(q("[data-label]"), { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.5, stagger: 0.12 }, 0.3)
          .fromTo(q("[data-won]"), { autoAlpha: 0, scale: 0.6 }, { autoAlpha: 1, scale: 1, duration: 0.6, ease: "back.out(2)" }, "-=0.2");
        // Count the percentages up while their columns grow.
        q("[data-percent]").forEach((node, index) => {
          const target = stages[index]?.probability ?? 0;
          const state = { n: 0 };
          tl.to(state, { n: target, duration: 0.9, onUpdate: () => (node.textContent = `${Math.round(state.n)}%`) }, index * 0.12);
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <div ref={root}>
      {/* Column heights: a share of --chart-h, so every label sits right on top of its own column. */}
      <ol aria-label={probabilityLabel} className="grid grid-cols-6 items-end gap-2 [--chart-h:11rem] sm:gap-4 sm:[--chart-h:18rem]">
        {stages.map((stage, index) => (
          <li key={stage.name} className="flex flex-col justify-end gap-3">
            <span data-label="" data-reveal="" className="grid gap-0.5">
              <span data-percent="" className="text-xl font-bold tracking-[-0.04em] tabular-nums sm:text-4xl">
                {stage.probability}%
              </span>
              <span className="truncate text-[0.625rem] text-muted-foreground sm:text-sm">{stage.name}</span>
            </span>
            <span
              data-col=""
              aria-hidden
              className={cn("block w-full rounded-t-xl rounded-b-md sm:rounded-t-2xl", FILLS[index])}
              style={{ height: `calc(var(--chart-h) * ${stage.probability} / 100)` }}
            />
          </li>
        ))}
        {/* The goal: a dashed full-height column with the check on top. */}
        <li className="flex flex-col justify-end gap-3">
          <span data-won="" data-reveal="" className="grid justify-items-start gap-1.5">
            <span className="brand-fill grid size-9 place-items-center rounded-full text-black shadow-[0_0_40px_-6px_rgb(0_201_255/70%)] sm:size-12">
              <CheckIcon className="size-5 sm:size-6" strokeWidth={3} />
            </span>
            <span className="truncate text-[0.625rem] font-semibold sm:text-sm">{won}</span>
          </span>
          <span aria-hidden className="block h-[var(--chart-h)] w-full rounded-t-xl rounded-b-md border border-dashed border-white/20 sm:rounded-t-2xl" />
        </li>
      </ol>
    </div>
  );
}
