"use client";

import { useRef } from "react";
import { cn } from "@/lib/utils";
import { EASE_OUT, gsap, MOTION_OK, useGSAP } from "@/components/motion/gsap";

type RevealProps = {
  children: React.ReactNode;
  className?: string;
  /** Animate the direct `[data-reveal]` descendants one after another instead of the wrapper itself. */
  stagger?: number;
  /** Start when scrolled into view instead of on mount. */
  onScroll?: boolean;
  delay?: number;
  y?: number;
  as?: "div" | "section" | "ul" | "ol";
};

/**
 * Fade-and-rise entrance. Targets carry `data-reveal`, which CSS keeps transparent until
 * GSAP takes over (only when motion is allowed), so there is no flash of the final state.
 */
export function Reveal({ children, className, stagger, onScroll = false, delay = 0, y = 18, as: Tag = "div" }: RevealProps) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const targets = stagger ? el.querySelectorAll<HTMLElement>("[data-reveal]") : [el];
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.fromTo(
          targets,
          { autoAlpha: 0, y },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.7,
            delay,
            ease: EASE_OUT,
            stagger: stagger ?? 0,
            clearProps: "transform",
            scrollTrigger: onScroll ? { trigger: el, start: "top 85%", once: true } : undefined,
          },
        );
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <Tag ref={root as React.Ref<never>} data-reveal={stagger ? undefined : ""} className={cn(className)}>
      {children}
    </Tag>
  );
}
