"use client";

import { useTranslations } from "next-intl";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/**
 * Shows a disabled control with the «Not available in guest access» tooltip. Disabled elements
 * do not get pointer events, so the focusable wrapper carries the tooltip.
 */
export function GuestLocked({ children, className }: { children: React.ReactNode; className?: string }) {
  const t = useTranslations("guest");
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          aria-label={t("locked")}
          data-guest-locked=""
          className={cn("inline-flex cursor-not-allowed rounded-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none", className)}
        >
          <span aria-hidden className="pointer-events-none inline-flex w-full">
            {children}
          </span>
        </span>
      </TooltipTrigger>
      <TooltipContent>{t("locked")}</TooltipContent>
    </Tooltip>
  );
}
