"use client";

import { CircleCheckIcon, InfoIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Spinner } from "@/components/ui/spinner";
import { useRouter } from "@/i18n/navigation";

const POLL_MS = 2000;
const MAX_WAIT_MS = 30_000;

/**
 * After Stripe Checkout (SPEC §7.4): while the webhook has not activated the subscription the page
 * shows "Activating…" and refreshes itself, for up to 30 seconds.
 */
export function CheckoutStatus({ outcome, active }: { outcome: "success" | "canceled"; active: boolean }) {
  const t = useTranslations("app.billing");
  const router = useRouter();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (outcome !== "success" || active) return;
    const started = Date.now();
    const timer = window.setInterval(() => {
      if (Date.now() - started >= MAX_WAIT_MS) {
        window.clearInterval(timer);
        setTimedOut(true);
        return;
      }
      router.refresh();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [outcome, active, router]);

  if (outcome === "canceled") {
    return (
      <p role="status" className="flex items-center gap-2 rounded-xl bg-surface-2 p-3.5 text-sm ring-1 ring-white/[0.07]">
        <InfoIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        {t("checkoutCanceled")}
      </p>
    );
  }
  if (active) {
    return (
      <p role="status" className="flex items-center gap-2 rounded-xl border border-success/25 bg-success/[0.07] p-3.5 text-sm">
        <CircleCheckIcon className="size-4 shrink-0 text-success" aria-hidden />
        {t("activated")}
      </p>
    );
  }
  return (
    <div role="status" aria-live="polite" className="flex items-start gap-3 rounded-xl border border-primary/25 bg-primary/[0.05] p-3.5 text-sm">
      {timedOut ? (
        <InfoIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
      ) : (
        <Spinner className="mt-0.5" />
      )}
      <div className="grid gap-0.5">
        <span className="font-medium">{t("activating")}</span>
        <span className="text-muted-foreground">{timedOut ? t("activationSlow") : t("activatingText")}</span>
      </div>
    </div>
  );
}
