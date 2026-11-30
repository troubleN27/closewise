"use client";

import { useRef } from "react";
import { gsap, MOTION_OK, useGSAP } from "@/components/motion/gsap";

/**
 * Plays the hero's one moment: the deal card marked `data-leave` slides out of "Negotiation"
 * and the one marked `data-arrive` lands in "Won" with a short glow. Once, after a beat.
 * With reduced motion CSS shows the final state (see globals.css).
 */
export function DealHandoff({ children, className }: { children: React.ReactNode; className?: string }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const leave = root.current?.querySelector<HTMLElement>("[data-leave]");
        const arrive = root.current?.querySelector<HTMLElement>("[data-arrive]");
        if (!leave || !arrive) return;
        gsap
          .timeline({ delay: 1.1 })
          .to(leave, { x: 28, autoAlpha: 0, duration: 0.55, ease: "power2.in" })
          .to(leave, { height: 0, paddingTop: 0, paddingBottom: 0, marginTop: -8, borderWidth: 0, duration: 0.35, ease: "power2.inOut" })
          .fromTo(arrive, { x: -28, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.6, ease: "back.out(1.6)" }, "-=0.45")
          .fromTo(
            arrive,
            { boxShadow: "0 0 0 0 rgb(146 254 157 / 0%)" },
            { boxShadow: "0 0 0 4px rgb(146 254 157 / 35%), 0 0 28px rgb(146 254 157 / 35%)", duration: 0.35, yoyo: true, repeat: 1 },
          );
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
