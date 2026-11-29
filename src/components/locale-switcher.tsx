"use client";

import { useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { LanguagesIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { authClient } from "@/lib/auth-client";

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

export function LocaleSwitcher({ persist = false }: { persist?: boolean }) {
  const locale = useLocale();
  const t = useTranslations("common");
  const { changeLocale, isPending } = useChangeLocale(persist);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" disabled={isPending} aria-label={t("language")}>
          <LanguagesIcon />
          <span className="uppercase">{locale}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={locale} onValueChange={(value) => changeLocale(value as Locale)}>
          {routing.locales.map((item) => (
            <DropdownMenuRadioItem key={item} value={item}>
              {t(`languages.${item}`)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
