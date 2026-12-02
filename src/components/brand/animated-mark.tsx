"use client";

import { useId, useRef } from "react";
import { cn } from "@/lib/utils";
import { gsap, MOTION_OK, useGSAP } from "@/components/motion/gsap";

/** Bottom edge shared by the three columns, in the 48×48 drawing. */
const BASELINE = 42;

/**
 * The "Steps" mark, large, building itself: the three columns rise one by one from the same
 * baseline, then the check is drawn — a deal closing. Same drawing as `LogoMark`.
 * The parts are hidden by CSS (`data-mark-part`) until the animation starts, so the finished
 * mark never flashes before hydration. Static with reduced motion.
 * The view box is cropped to the drawing itself (check caps included), so the box is the ink
 * and the mark lines up with text around it.
 */
export function AnimatedMark({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  const root = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      const svg = root.current;
      if (!svg) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const bars = svg.querySelectorAll<SVGRectElement>("[data-bar]");
        const check = svg.querySelector<SVGPathElement>("[data-check]");
        const length = check?.getTotalLength() ?? 0;
        gsap
          .timeline({ delay: 0.25 })
          .set(bars, { visibility: "visible", animation: "none" })
          // Grow the real height up from the baseline (attributes, not a transform, so every
          // column stays exactly on the same line).
          .from(bars, { attr: { y: BASELINE, height: 0 }, duration: 0.55, stagger: 0.32, ease: "power3.out" })
          // The check shows up only when it starts drawing (a round cap would otherwise leave a dot).
          .set(check, { visibility: "visible", animation: "none" }, "+=0.05")
          .fromTo(
            check,
            { strokeDasharray: length, strokeDashoffset: length },
            { strokeDashoffset: 0, duration: 0.55, ease: "power3.out" },
            "<",
          );
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <svg ref={root} viewBox="4 4.5 42.5 37.5" aria-hidden className={cn("overflow-visible", className)}>
      <defs>
        <linearGradient id={`${id}-l`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff27a" />
          <stop offset="1" stopColor="#c8ff4d" />
        </linearGradient>
        <linearGradient id={`${id}-a`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2f6bff" />
          <stop offset="1" stopColor="#00c9ff" />
        </linearGradient>
        <linearGradient id={`${id}-o`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffb36b" />
          <stop offset="1" stopColor="#ff7a2f" />
        </linearGradient>
        <linearGradient id={`${id}-b`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#92fe9d" />
          <stop offset="1" stopColor="#00c9ff" />
        </linearGradient>
        <filter id={`${id}-glow`} filterUnits="userSpaceOnUse" x="-10" y="-10" width="70" height="66">
          <feGaussianBlur stdDeviation="1.6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <rect data-bar="" data-mark-part="" x="4" y="30" width="8" height="12" rx="2.6" fill={`url(#${id}-l)`} />
      <rect data-bar="" data-mark-part="" x="14.5" y="22" width="8" height="20" rx="2.6" fill={`url(#${id}-a)`} />
      <rect data-bar="" data-mark-part="" x="25" y="26" width="8" height="16" rx="2.6" fill={`url(#${id}-o)`} />
      <path
        data-check=""
        data-mark-part=""
        d="M28 14 L33.5 19.5 L44 7"
        fill="none"
        stroke={`url(#${id}-b)`}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
        filter={`url(#${id}-glow)`}
      />
    </svg>
  );
}
