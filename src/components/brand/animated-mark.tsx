"use client";

import { useId, useRef } from "react";
import { cn } from "@/lib/utils";
import { gsap, MOTION_OK, useGSAP } from "@/components/motion/gsap";

/**
 * The "Steps" mark, large, building itself: the three columns rise one after another and the
 * check is drawn on top — a deal closing. Same drawing as `LogoMark`. Static with reduced motion.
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
        const check = svg.querySelector<SVGPathElement>("[data-check]");
        const length = check?.getTotalLength() ?? 0;
        gsap
          .timeline({ delay: 0.3 })
          .fromTo(svg.querySelectorAll("[data-bar]"), { scaleY: 0 }, { scaleY: 1, duration: 0.7, stagger: 0.14, ease: "back.out(1.6)", transformOrigin: "50% 100%" })
          .fromTo(check, { strokeDasharray: length, strokeDashoffset: length }, { strokeDashoffset: 0, duration: 0.6, ease: "power2.out" }, "-=0.15");
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <svg ref={root} viewBox="0 0 48 48" aria-hidden className={cn("overflow-visible", className)}>
      <defs>
        <linearGradient id={`${id}-l`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff27a" />
          <stop offset="1" stopColor="#c8ff4d" />
        </linearGradient>
        <linearGradient id={`${id}-a`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2f6bff" />
          <stop offset="1" stopColor="#00c9ff" />
        </linearGradient>
        <linearGradient id={`${id}-e`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffb36b" />
          <stop offset="1" stopColor="#ff7a2f" />
        </linearGradient>
        <linearGradient id={`${id}-b`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#92fe9d" />
          <stop offset="1" stopColor="#00c9ff" />
        </linearGradient>
        <filter id={`${id}-glow`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="1.6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <rect data-bar="" x="3" y="33" width="8" height="10" rx="2.6" fill={`url(#${id}-l)`} />
      <rect data-bar="" x="13" y="26" width="8" height="17" rx="2.6" fill={`url(#${id}-a)`} />
      <rect data-bar="" x="23" y="19" width="8" height="24" rx="2.6" fill={`url(#${id}-e)`} />
      <path
        data-check=""
        d="M31.5 16.5 L36.5 21.5 L45.5 6.5"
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
