"use client";

import { useRef } from "react";
import { useLocale } from "next-intl";
import { EASE_OUT, gsap, MOTION_OK, useGSAP } from "@/components/motion/gsap";

type CountUpProps = {
  value: number;
  /** Intl options, e.g. `{ style: "currency", currency: "USD", maximumFractionDigits: 0 }`. */
  format?: Intl.NumberFormatOptions;
  duration?: number;
  className?: string;
};

/**
 * A number that counts up from zero on mount. Server-rendered with the final value,
 * so it is correct without JS and with reduced motion.
 */
export function CountUp({ value, format, duration = 1.1, className }: CountUpProps) {
  const locale = useLocale();
  const ref = useRef<HTMLSpanElement>(null);
  const formatter = new Intl.NumberFormat(locale, format);
  const final = formatter.format(value);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el || !Number.isFinite(value) || value === 0) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const state = { n: 0 };
        gsap.to(state, {
          n: value,
          duration,
          ease: EASE_OUT,
          onUpdate: () => {
            el.textContent = formatter.format(Number.isInteger(value) ? Math.round(state.n) : state.n);
          },
          onComplete: () => {
            el.textContent = final;
          },
        });
        return () => {
          el.textContent = final;
        };
      });
      return () => mm.revert();
    },
    { dependencies: [value, final], revertOnUpdate: true },
  );

  return (
    <span ref={ref} className={className}>
      {final}
    </span>
  );
}
