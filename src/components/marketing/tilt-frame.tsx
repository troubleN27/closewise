"use client";

import { useRef } from "react";
import { cn } from "@/lib/utils";
import { gsap, MOTION_OK, useGSAP } from "@/components/motion/gsap";

/**
 * Hero product frame: starts tipped back in perspective and settles flat as the page scrolls
 * (scrubbed to the scroll position). Flat from the start with reduced motion.
 */
export function TiltFrame({ children, className }: { children: React.ReactNode; className?: string }) {
  const root = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.fromTo(
          inner.current,
          { rotateX: 18, scale: 0.94, y: 24 },
          {
            rotateX: 0,
            scale: 1,
            y: 0,
            ease: "none",
            scrollTrigger: { trigger: root.current, start: "top 95%", end: "top 25%", scrub: 0.6 },
          },
        );
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <div ref={root} className={cn("[perspective:1600px]", className)}>
      <div ref={inner} className="origin-top will-change-transform">
        {children}
      </div>
    </div>
  );
}
