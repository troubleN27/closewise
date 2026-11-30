import { cn } from "@/lib/utils";

/**
 * Closewise mark: an open ring that closes on a check — a deal brought home.
 * Drawn on the brand gradient tile; the stroke is black for contrast.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "brand-fill inline-flex size-7 shrink-0 items-center justify-center rounded-[9px] text-black shadow-[0_0_20px_-6px_rgb(0_201_255/70%)]",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" fill="none" className="size-[70%]">
        <path
          d="M18.4 8.1A7.6 7.6 0 1 0 19.6 12"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path d="m9 11.6 2.7 2.7L20.5 5.6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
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
