"use client";

import { useCallback, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { usePathname, useRouter } from "@/i18n/navigation";
import { updateQuery } from "@/lib/crm-filters";

/** Reads and updates list filters in the URL (SPEC §6.1); `pending` is true while the list reloads. */
export function useListQuery() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const setQuery = useCallback(
    (changes: Record<string, string | null | undefined>) => {
      const next = updateQuery(new URLSearchParams(searchParams.toString()), changes);
      const query = next.toString();
      startTransition(() => {
        router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
      });
    },
    [pathname, router, searchParams],
  );

  return { searchParams, setQuery, pending };
}
