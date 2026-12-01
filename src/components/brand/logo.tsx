"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Closewise mark "Steps": three columns grow like money moving through the pipeline stages
 * (Lemon, Azure, Electric) and the last step turns into a check in the brand gradient — a closed deal.
 * Gradient ids are unique per instance, so a hidden copy never takes the others' fills with it.
 * The same drawing lives in `src/app/icon.svg` (browser tab) and `public/brand/` (emails).
 */
export function LogoMark({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={cn("inline-block size-7 shrink-0", className)}>
      <defs>
        <linearGradient id={`${id}-lemon`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff27a" />
          <stop offset="1" stopColor="#c8ff4d" />
        </linearGradient>
        <linearGradient id={`${id}-azure`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2f6bff" />
          <stop offset="1" stopColor="#00c9ff" />
        </linearGradient>
        <linearGradient id={`${id}-electric`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5b7bff" />
          <stop offset="1" stopColor="#1f2fd0" />
        </linearGradient>
        <linearGradient id={`${id}-brand`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#92fe9d" />
          <stop offset="1" stopColor="#00c9ff" />
        </linearGradient>
      </defs>
      <rect x="4" y="30" width="8" height="12" rx="2.6" fill={`url(#${id}-lemon)`} />
      <rect x="14.5" y="22" width="8" height="20" rx="2.6" fill={`url(#${id}-azure)`} />
      <rect x="25" y="26" width="8" height="16" rx="2.6" fill={`url(#${id}-electric)`} />
      <path
        d="M28 14 L33.5 19.5 L44 7"
        fill="none"
        stroke={`url(#${id}-brand)`}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 text-[1.0625rem] font-bold tracking-[-0.02em]", className)}>
      <LogoMark />
      Closewise
    </span>
  );
}
