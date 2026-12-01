"use client";

import { useEffect, useState } from "react";
import { CheckIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type RailStage = { name: string; fill: string };

/**
 * Pipeline bar that sticks under the site header while the story scrolls: the stage whose
 * section is in the middle of the screen lights up, the bar fills to it and the ticket of the
 * deal we follow shows its stage. Sections are found by `[data-story-stage]`.
 */
export function StoryRail({
  stages,
  won,
  deal,
  amount,
  progressLabel,
}: {
  stages: RailStage[];
  won: string;
  deal: string;
  amount: string;
  progressLabel: string[];
}) {
  const [active, setActive] = useState(0);
  const all = [...stages, { name: won, fill: "brand-fill" }];

  useEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-story-stage]"));
    if (sections.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.storyStage));
        }
      },
      { rootMargin: "-40% 0px -55% 0px" },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="sticky top-16 z-30 border-y border-white/[0.06] bg-black/90 md:top-[4.5rem]" aria-hidden>
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3 sm:px-6">
        <ol className="grid min-w-0 flex-1 grid-cols-6 gap-1.5">
          {all.map((stage, index) => {
            const reached = index <= active;
            return (
              <li key={stage.name} className="grid min-w-0 gap-1.5">
                <span className="h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                  <span
                    className={cn("block h-full rounded-full transition-[width] duration-700 ease-[cubic-bezier(0.65,0,0.35,1)]", stage.fill)}
                    style={{ width: reached ? "100%" : "0%" }}
                  />
                </span>
                <span
                  className={cn(
                    "hidden items-center gap-1 truncate text-xs font-medium transition-colors duration-300 sm:flex",
                    index === active ? "text-foreground" : reached ? "text-foreground/60" : "text-muted-foreground/60",
                  )}
                >
                  {index === all.length - 1 ? <CheckIcon className="size-3 shrink-0" /> : null}
                  <span className="truncate">{stage.name}</span>
                </span>
              </li>
            );
          })}
        </ol>
        {/* The ticket of the deal we follow. */}
        <div className="hidden shrink-0 items-center gap-3 rounded-xl bg-surface-2 py-1.5 pr-3 pl-1.5 ring-1 ring-white/10 md:flex">
          <span className={cn("h-8 w-1.5 rounded-full transition-colors duration-500", all[active].fill)} />
          <span className="grid leading-tight">
            <span key={active} className="animate-in text-[0.6875rem] text-muted-foreground duration-500 fade-in-0 slide-in-from-bottom-1">
              {progressLabel[Math.min(active, progressLabel.length - 1)]}
            </span>
            <span className="max-w-52 truncate text-xs font-semibold">{deal}</span>
          </span>
          <span className="text-sm font-bold tabular-nums">{amount}</span>
        </div>
        <span key={`m-${active}`} className="animate-in text-xs font-semibold duration-500 fade-in-0 sm:hidden">
          {all[active].name}
        </span>
      </div>
    </div>
  );
}
