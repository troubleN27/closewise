"use client";

import { CheckIcon, ExternalLinkIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useActionError } from "@/components/billing/upgrade-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { PRO_PRICES, type BillingInterval } from "@/lib/plans";
import { cn } from "@/lib/utils";
import { createCheckoutSession, createPortalSession } from "@/server/billing-actions";

/** Opens the Stripe Customer Portal (card, interval, cancellation, invoices). */
export function PortalButton({
  slug,
  label,
  variant = "outline",
  size,
}: {
  slug: string;
  label: string;
  variant?: "outline" | "default";
  size?: "sm" | "default";
}) {
  const locale = useLocale();
  const showError = useActionError();
  const [pending, startTransition] = useTransition();

  function open() {
    startTransition(async () => {
      const result = await createPortalSession(slug, { locale });
      if (!result.ok) {
        showError(result);
        return;
      }
      window.location.assign(result.data.url);
    });
  }

  return (
    <Button variant={variant} size={size} onClick={open} disabled={pending}>
      {pending ? <Spinner /> : <ExternalLinkIcon aria-hidden />}
      {label}
    </Button>
  );
}

/** Month / year switch and the "Upgrade to Pro" button that starts Stripe Checkout (SPEC §7.4). */
export function UpgradePanel({ slug, trialAvailable }: { slug: string; trialAvailable: boolean }) {
  const t = useTranslations("app.billing");
  const locale = useLocale();
  const showError = useActionError();
  const [interval, setInterval] = useState<BillingInterval>("month");
  const [pending, startTransition] = useTransition();

  function upgrade() {
    startTransition(async () => {
      const result = await createCheckoutSession(slug, { interval, locale });
      if (!result.ok) {
        showError(result);
        return;
      }
      window.location.assign(result.data.url);
    });
  }

  const features = ["members", "unlimited", "csv", "reports"] as const;

  return (
    <div className="grid gap-5">
      <div role="radiogroup" aria-label={t("interval.label")} className="grid grid-cols-2 gap-2 sm:max-w-md">
        {(["month", "year"] as const).map((value) => {
          const active = interval === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setInterval(value)}
              className={cn(
                "grid gap-1 rounded-xl border p-3.5 text-left transition-[border-color,background-color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "border-primary/60 bg-primary/[0.06] shadow-[0_12px_30px_-18px_rgb(0_201_255/70%)]"
                  : "border-white/10 bg-surface-2 hover:border-white/20",
              )}
            >
              <span className="flex flex-wrap items-center justify-between gap-1 text-sm font-medium">
                {t(`interval.${value}`)}
                {value === "year" ? (
                  <span className="rounded-full border border-success/25 bg-success/10 px-2 py-0.5 text-xs font-medium text-success">
                    {t("interval.yearSave")}
                  </span>
                ) : null}
              </span>
              <span className="text-xl font-bold tracking-[-0.02em] tabular-nums">
                {value === "month"
                  ? t("interval.perMonth", { price: PRO_PRICES.month })
                  : t("interval.perYear", { price: PRO_PRICES.year })}
              </span>
            </button>
          );
        })}
      </div>

      <ul className="grid gap-2 text-sm">
        {features.map((key) => (
          <li key={key} className="flex items-start gap-2">
            <CheckIcon className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
            {t(`pro.${key}`)}
          </li>
        ))}
      </ul>

      <div className="grid gap-2">
        <Button className="w-full sm:w-fit" onClick={upgrade} disabled={pending}>
          {pending ? <Spinner /> : null}
          {t("upgradeButton")}
        </Button>
        <p className="text-sm text-muted-foreground">{trialAvailable ? t("trialNote") : t("noTrialNote")}</p>
      </div>
    </div>
  );
}
