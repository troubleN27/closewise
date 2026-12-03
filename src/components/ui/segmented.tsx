"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Option<T extends string> = { value: T; label: string };

type SegmentedProps<T extends string> = {
  value: T;
  options: ReadonlyArray<Option<T>>;
  onChange: (value: T) => void;
  "aria-label": string;
  disabled?: boolean;
  className?: string;
};

/**
 * Pill segment control (reference: Daily / Weekly / Monthly / Yearly). A radio group: arrows move
 * the choice, Tab enters and leaves. A soft thumb slides under the chosen option; it scrolls
 * sideways on narrow screens instead of wrapping.
 */
export function Segmented<T extends string>({ value, options, onChange, disabled, className, ...aria }: SegmentedProps<T>) {
  const list = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const [thumb, setThumb] = useState<{ left: number; width: number } | null>(null);
  const index = Math.max(0, options.findIndex((option) => option.value === value));

  useLayoutEffect(() => {
    const button = buttons.current[index];
    if (!button) return;
    setThumb({ left: button.offsetLeft, width: button.offsetWidth });
    button.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [index, options]);

  // Re-measure when the options change size (web font loaded, zoom, window width).
  useEffect(() => {
    const node = list.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      const button = buttons.current[index];
      if (button) setThumb({ left: button.offsetLeft, width: button.offsetWidth });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [index]);

  function select(next: number) {
    const target = (next + options.length) % options.length;
    buttons.current[target]?.focus();
    if (options[target].value !== value) onChange(options[target].value);
  }

  return (
    <div
      className={cn(
        "max-w-full overflow-x-auto rounded-full bg-surface-2 ring-1 ring-white/[0.07] [scrollbar-width:none]",
        disabled && "opacity-60",
        className,
      )}
    >
      <div ref={list} role="radiogroup" aria-label={aria["aria-label"]} className="relative flex w-max items-center gap-0.5 p-1">
        {thumb ? (
          <span
            aria-hidden
            className="absolute inset-y-1 left-0 rounded-full bg-white/[0.1] shadow-[inset_0_1px_0_rgb(255_255_255/8%)] transition-[transform,width] duration-300 ease-[cubic-bezier(0.65,0,0.35,1)]"
            style={{ width: thumb.width, transform: `translateX(${thumb.left}px)` }}
          />
        ) : null}
        {options.map((option, i) => {
          const checked = i === index;
          return (
            <button
              key={option.value}
              ref={(node) => {
                buttons.current[i] = node;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              disabled={disabled}
              onClick={() => select(i)}
              onKeyDown={(event) => {
                if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                  event.preventDefault();
                  select(i + 1);
                } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                  event.preventDefault();
                  select(i - 1);
                }
              }}
              className={cn(
                "relative z-10 h-7 rounded-full px-3.5 text-[0.8125rem] font-medium whitespace-nowrap outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-ring/70",
                checked ? "bg-white/[0.1] text-foreground" : "text-muted-foreground hover:text-foreground",
                // Once the thumb is measured it paints the chosen option; until then the button does.
                thumb && "bg-transparent",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
