"use client";

import { useRef } from "react";
import { cn } from "@/lib/utils";
import { gsap, MOTION_OK, useGSAP } from "@/components/motion/gsap";

/**
 * A headline whose words rise out of their own line one after another.
 * The full text stays in the DOM (one accessible string); without motion it simply shows.
 */
export function SplitTitle({
  text,
  className,
  as: Tag = "h1",
  delay = 0.1,
}: {
  text: string;
  className?: string;
  as?: "h1" | "h2" | "p";
  delay?: number;
}) {
  const root = useRef<HTMLHeadingElement>(null);
  const words = text.split(/\s+/).filter(Boolean);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.set(el, { autoAlpha: 1 });
        gsap.fromTo(
          el.querySelectorAll("[data-word]"),
          { yPercent: 115, rotate: 3 },
          { yPercent: 0, rotate: 0, duration: 0.9, ease: "power4.out", stagger: 0.055, delay },
        );
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [text] },
  );

  return (
    <Tag ref={root} data-reveal="" aria-label={text} className={cn(className)}>
      {words.map((word, index) => (
        // The clip box is widened sideways (padding + matching negative margin) so tight tracking
        // never cuts the edge of the last letter; the layout stays the same.
        <span key={index} aria-hidden className="-mx-[0.12em] inline-block overflow-hidden px-[0.12em] pb-[0.08em] align-bottom">
          <span data-word="" className="inline-block origin-bottom-left">
            {word}
          </span>
          {index < words.length - 1 ? " " : null}
        </span>
      ))}
    </Tag>
  );
}
