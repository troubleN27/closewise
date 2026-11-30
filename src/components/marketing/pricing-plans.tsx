"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { CheckIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { PLANS, PRO_PRICES, TRIAL_DAYS, type BillingInterval } from "@/lib/plans";
import { cn } from "@/lib/utils";

/** Free and Pro side by side with a month/year switch; all numbers come from `plans.ts`. */
export function PricingPlans({ ctaHref }: { ctaHref: string }) {
  const t = useTranslations("pricing");
  const [interval, setInterval] = useState<BillingInterval>("month");
  const free = PLANS.free;
  const pro = PLANS.pro;

  const freeItems = [
    t("limits.upToMembers", { count: free.members }),
    t("limits.upToContacts", { count: free.contacts }),
    t("limits.onePipeline"),
    t("limits.upToOpenDeals", { count: free.openDeals }),
    t("limits.export"),
    t("limits.basicDashboard"),
  ];
  const proItems = [
    t("limits.upToMembers", { count: pro.members }),
    t("limits.unlimitedContacts"),
    t("limits.unlimitedPipelines"),
    t("limits.unlimitedOpenDeals"),
    t("limits.exportImport"),
    t("limits.fullDashboard"),
  ];

  return (
    <div>
      <div role="radiogroup" aria-label={t("interval.label")} className="inline-flex rounded-lg bg-muted p-1">
        {(["month", "year"] as const).map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={interval === value}
            onClick={() => setInterval(value)}
            className={cn(
              "rounded-md px-4 py-1.5 text-sm font-medium text-muted-foreground transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              interval === value && "bg-background text-foreground shadow-sm",
            )}
          >
            {t(`interval.${value}`)}
            {value === "year" ? <span className="ml-2 text-xs text-success">{t("interval.save")}</span> : null}
          </button>
        ))}
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <PlanCard
          name={t("free.name")}
          text={t("free.text")}
          price={t("free.price")}
          per={t("free.per")}
          items={freeItems}
          cta={<Button asChild variant="outline" className="h-11 w-full text-base"><Link href={ctaHref}>{t("free.cta")}</Link></Button>}
        />
        <PlanCard
          highlighted
          name={t("pro.name")}
          text={t("pro.text")}
          price={`$${PRO_PRICES[interval]}`}
          per={interval === "month" ? t("pro.perMonth") : t("pro.perYear")}
          hint={
            interval === "year"
              ? t("pro.yearHint", { monthly: (PRO_PRICES.year / 12).toFixed(2).replace(/\.00$/, "") })
              : undefined
          }
          items={proItems}
          note={t("pro.trial", { days: TRIAL_DAYS })}
          cta={<Button asChild className="h-11 w-full text-base"><Link href={ctaHref}>{t("pro.cta")}</Link></Button>}
        />
      </div>
    </div>
  );
}

function PlanCard({
  name,
  text,
  price,
  per,
  hint,
  items,
  note,
  cta,
  highlighted = false,
}: {
  name: string;
  text: string;
  price: string;
  per: string;
  hint?: string;
  items: string[];
  note?: string;
  cta: React.ReactNode;
  highlighted?: boolean;
}) {
  return (
    <section
      className={cn(
        "flex flex-col rounded-2xl border bg-card p-6 sm:p-8",
        highlighted && "border-primary ring-1 ring-primary",
      )}
    >
      <h2 className="text-xl font-semibold">{name}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
      <p className="mt-6 flex items-baseline gap-2">
        <span className="text-5xl font-semibold tracking-tight tabular-nums">{price}</span>
        <span className="text-muted-foreground">{per}</span>
      </p>
      <p className="mt-1 h-5 text-sm text-muted-foreground">{hint}</p>
      <ul className="mt-6 grid flex-1 content-start gap-3">
        {items.map((item) => (
          <li key={item} className="flex gap-3 text-sm">
            <CheckIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
            {item}
          </li>
        ))}
      </ul>
      <div className="mt-8">{cta}</div>
      {note ? <p className="mt-3 text-center text-xs text-muted-foreground">{note}</p> : null}
    </section>
  );
}
