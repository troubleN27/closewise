"use client";

import { useRef, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

/** Switches the URL locale; when `persist` is set, also saves it to the user's profile. */
export function useChangeLocale(persist = false) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  function changeLocale(next: Locale) {
    startTransition(async () => {
      if (persist) {
        await authClient.updateUser({ locale: next });
      }
      const query = typeof window === "undefined" ? "" : window.location.search;
      // Pathname from next-intl is locale-free, so it can be reused for the target locale.
      router.replace(`${pathname}${query}`, { locale: next });
    });
  }

  return { changeLocale, isPending };
}

type LocaleSliderProps = {
  value: Locale;
  onChange: (next: Locale) => void;
  disabled?: boolean;
  /** `sm` for headers, `md` for forms and menus. */
  size?: "sm" | "md";
  className?: string;
  id?: string;
  "aria-labelledby"?: string;
};

/**
 * RU | EN slider: a pill with a gradient thumb that slides to the chosen language.
 * A radio group under the hood — arrows move the choice, Tab enters and leaves.
 */
export function LocaleSlider({ value, onChange, disabled, size = "sm", className, id, ...aria }: LocaleSliderProps) {
  const t = useTranslations("common");
  const locales = routing.locales;
  const index = Math.max(0, locales.indexOf(value));
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function select(next: number) {
    const target = locales[(next + locales.length) % locales.length];
    refs.current[locales.indexOf(target)]?.focus();
    if (target !== value) onChange(target);
  }

  return (
    <div
      id={id}
      role="radiogroup"
      aria-label={aria["aria-labelledby"] ? undefined : t("language")}
      aria-labelledby={aria["aria-labelledby"]}
      aria-disabled={disabled || undefined}
      className={cn(
        "relative inline-grid shrink-0 grid-flow-col auto-cols-fr items-center rounded-full border border-border bg-surface-2 p-0.5 select-none",
        size === "sm" ? "h-8 text-xs" : "h-9 text-sm",
        disabled && "opacity-60",
        className,
      )}
    >
      <span
        aria-hidden
        className="brand-fill absolute inset-y-0.5 left-0.5 rounded-full shadow-[0_0_18px_-4px_rgb(0_201_255/60%)] transition-transform duration-300 ease-[cubic-bezier(0.65,0,0.35,1)]"
        style={{
          width: `calc((100% - 4px) / ${locales.length})`,
          transform: `translateX(${index * 100}%)`,
        }}
      />
      {locales.map((item, i) => {
        const checked = item === value;
        return (
          <button
            key={item}
            ref={(node) => {
              refs.current[i] = node;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={t(`languages.${item}`)}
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
              "relative z-10 h-full rounded-full font-medium tracking-wide uppercase outline-none transition-colors duration-300 focus-visible:ring-2 focus-visible:ring-ring/70",
              size === "sm" ? "min-w-10 px-2.5" : "min-w-12 px-3",
              checked ? "text-black" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {item}
          </button>
        );
      })}
    </div>
  );
}

/** The language slider wired to the URL (and, with `persist`, to the profile). */
export function LocaleSwitcher({ persist = false, size, className }: { persist?: boolean; size?: "sm" | "md"; className?: string }) {
  const locale = useLocale() as Locale;
  const { changeLocale, isPending } = useChangeLocale(persist);
  // Move the thumb right away; the route change follows.
  const [pending, setPending] = useState<Locale | null>(null);
  const value = isPending && pending ? pending : locale;

  return (
    <LocaleSlider
      value={value}
      size={size}
      className={className}
      disabled={isPending}
      onChange={(next) => {
        setPending(next);
        changeLocale(next);
      }}
    />
  );
}
