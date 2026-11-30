"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

const EVENT = "closewise:columns";
/** Fallback when localStorage is unavailable (private mode): kept for this tab only. */
const memory = new Map<string, string>();

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

/**
 * Column visibility kept in this browser (per workspace and table). The server render uses the
 * defaults; the stored choice applies after hydration, without a mismatch.
 */
export function useStoredVisibility(key: string, defaults: Record<string, boolean>) {
  const raw = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  );

  const visibility = useMemo<Record<string, boolean>>(() => {
    if (!raw) return defaults;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        const stored = parsed as Record<string, unknown>;
        return Object.fromEntries(
          Object.entries(defaults).map(([id, value]) => [id, typeof stored[id] === "boolean" ? stored[id] : value]),
        );
      }
    } catch {
      // Ignore a corrupted value and fall back to the defaults.
    }
    return defaults;
  }, [raw, defaults]);

  const setVisibility = useCallback(
    (next: Record<string, boolean>) => {
      const value = JSON.stringify(next);
      try {
        window.localStorage.setItem(key, value);
      } catch {
        memory.set(key, value);
      }
      window.dispatchEvent(new Event(EVENT));
    },
    [key],
  );

  return [visibility, setVisibility] as const;
}
