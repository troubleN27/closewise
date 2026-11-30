"use client";

import { useSyncExternalStore } from "react";
import { useLocale } from "next-intl";

const noopSubscribe = () => () => {};

/**
 * Date/time in the viewer's browser time zone. The server does not know it (no stored time zone),
 * so the text appears after hydration; the server render keeps an empty, same-size placeholder.
 */
export function LocalDate({
  value,
  options = { dateStyle: "medium" },
  className,
}: {
  value: Date | string;
  options?: Intl.DateTimeFormatOptions;
  className?: string;
}) {
  const locale = useLocale();
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const date = typeof value === "string" ? new Date(value) : value;
  return (
    <time dateTime={date.toISOString()} className={className} suppressHydrationWarning>
      {hydrated ? new Intl.DateTimeFormat(locale, options).format(date) : " "}
    </time>
  );
}
