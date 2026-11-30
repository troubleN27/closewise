"use client";

import { useEffect } from "react";
import { useRouter } from "@/i18n/navigation";
import { TIME_ZONE_COOKIE, isValidTimeZone } from "@/lib/timezone";

/**
 * Stores the browser's time zone in a cookie so the server computes "today" and month
 * boundaries for the viewer; re-renders the page once when the zone differs from the one used.
 */
export function TimezoneSync({ serverTimeZone }: { serverTimeZone: string }) {
  const router = useRouter();
  useEffect(() => {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!timeZone || !isValidTimeZone(timeZone) || timeZone === serverTimeZone) return;
    document.cookie = `${TIME_ZONE_COOKIE}=${encodeURIComponent(timeZone)}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }, [router, serverTimeZone]);
  return null;
}
