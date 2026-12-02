"use client";

import { useRef } from "react";
import { cn } from "@/lib/utils";
import { gsap, MOTION_OK, useGSAP } from "@/components/motion/gsap";

/**
 * A picture that is uncovered from the bottom up as it scrolls into view, settling from a slight
 * zoom — like a photo pulled out of a sleeve. Shown as is with reduced motion.
 */
export function ImageReveal({ children, className }: { children: React.ReactNode; className?: string }) {
  const root = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap
          .timeline({ scrollTrigger: { trigger: root.current, start: "top 88%", once: true } })
          .fromTo(root.current, { clipPath: "inset(18% 0% 0% 0% round 24px)" }, { clipPath: "inset(0% 0% 0% 0% round 24px)", duration: 1.1, ease: "power3.out" })
          .fromTo(inner.current, { scale: 1.08 }, { scale: 1, duration: 1.4, ease: "power3.out" }, 0);
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <div ref={root} className={cn("overflow-hidden rounded-[1.5rem]", className)}>
      <div ref={inner} className="origin-top will-change-transform">
        {children}
      </div>
    </div>
  );
}
