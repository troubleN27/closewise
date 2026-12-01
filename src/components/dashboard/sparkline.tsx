"use client";

import { useId, useRef } from "react";
import { gsap, MOTION_OK, useGSAP } from "@/components/motion/gsap";

/**
 * Small trend line for metric cards (reference: the wavy line in "Today's Revenue").
 * Draws only real series; the stroke is drawn in on mount when motion is allowed.
 */
export function Sparkline({ values, className, color }: { values: number[]; className?: string; color?: string }) {
  const id = useId().replace(/:/g, "");
  const path = useRef<SVGPathElement>(null);
  const width = 120;
  const height = 44;

  useGSAP(
    () => {
      const el = path.current;
      if (!el) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const length = el.getTotalLength();
        gsap.fromTo(el, { strokeDasharray: length, strokeDashoffset: length }, { strokeDashoffset: 0, duration: 1.2, ease: "power2.out", delay: 0.2 });
      });
      return () => mm.revert();
    },
    { dependencies: [values.join(",")] },
  );

  if (values.length < 2) return null;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const points = values.map((value, i) => ({
    x: (i / (values.length - 1)) * width,
    y: 6 + (1 - (value - min) / span) * (height - 12),
  }));
  // Smooth curve through the points (Catmull-Rom → cubic Bézier).
  let d = `M${points[0].x},${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C${c1.x},${c1.y} ${c2.x},${c2.y} ${p2.x},${p2.y}`;
  }

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={className} aria-hidden preserveAspectRatio="none" overflow="visible">
      <defs>
        <linearGradient id={`spark-${id}`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor="#92fe9d" />
          <stop offset="100%" stopColor="#00c9ff" />
        </linearGradient>
        <filter id={`glow-${id}`} x="-20%" y="-50%" width="140%" height="200%">
          <feGaussianBlur stdDeviation="2.4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <path
        ref={path}
        d={d}
        fill="none"
        stroke={`url(#spark-${id})`}
        // CSS custom properties work in style, not in SVG presentation attributes.
        style={color ? { stroke: color } : undefined}
        strokeWidth="2.2"
        strokeLinecap="round"
        filter={`url(#glow-${id})`}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
