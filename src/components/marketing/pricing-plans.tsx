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
      <div role="radiogroup" aria-label={t("interval.label")} className="inline-flex rounded-full bg-surface-2 p-1 ring-1 ring-white/[0.07]">
        {(["month", "year"] as const).map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={interval === value}
            onClick={() => setInterval(value)}
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-medium text-muted-foreground transition-colors duration-200 outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              interval === value && "bg-white/[0.1] text-foreground",
            )}
          >
            {t(`interval.${value}`)}
            {value === "year" ? <span className="ml-2 text-xs font-semibold text-tone-yellow">{t("interval.save")}</span> : null}
          </button>
        ))}
      </div>

      <div role="group" aria-label={t("board")} className="mt-10 grid gap-5 md:grid-cols-2">
        <PlanCard
          stage={t("free.stage")}
          line="tone-fill-yellow"
          name={t("free.name")}
          text={t("free.text")}
          price={t("free.price")}
          per={t("free.per")}
          items={freeItems}
          cta={<Button asChild variant="outline" className="h-11 w-full text-base"><Link href={ctaHref}>{t("free.cta")}</Link></Button>}
        />
        <PlanCard
          highlighted
          stage={t("pro.stage")}
          line="brand-fill"
          stamp={t("pro.stamp")}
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
  stage,
  line,
  stamp,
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
  stage: string;
  line: string;
  stamp?: string;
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
    // A plan as a deal card standing in its own board column.
    <section className="relative flex flex-col overflow-hidden rounded-[1.75rem] bg-surface/90 ring-1 ring-white/[0.07]">
      <span aria-hidden className={cn("h-1", line)} />
      <header className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
        <span className="text-sm font-bold">{stage}</span>
        {stamp ? (
          <span className="brand-fill rotate-[4deg] rounded-full px-3 py-1 text-xs font-bold text-black shadow-[0_8px_24px_-10px_rgb(0_201_255/80%)]">
            {stamp}
          </span>
        ) : null}
      </header>
      <div
        className={cn(
          "relative isolate mx-2.5 mb-2.5 flex flex-1 flex-col overflow-hidden rounded-[1.375rem] bg-surface-2 p-6 ring-1 ring-white/[0.07] sm:p-8",
          highlighted && "shadow-[0_40px_90px_-40px_rgb(0_201_255/55%)] ring-primary/40",
        )}
      >
        {highlighted ? <div aria-hidden className="glow-top pointer-events-none absolute inset-0 -z-10 opacity-90" /> : null}
        <h2 className="text-xl font-bold tracking-[-0.02em]">
          {highlighted ? <span className="brand-fill rounded-lg px-2.5 py-0.5 text-black">{name}</span> : name}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{text}</p>
        <p className="mt-6 flex items-baseline gap-2 overflow-hidden">
          <span key={price} className="animate-in text-6xl font-bold tracking-[-0.05em] tabular-nums duration-500 fade-in-0 slide-in-from-bottom-6">
            {price}
          </span>
          <span className="text-muted-foreground">{per}</span>
        </p>
        <p className="mt-1 h-5 text-sm text-muted-foreground">{hint}</p>
        <ul className="mt-6 grid flex-1 content-start gap-3">
          {items.map((item) => (
            <li key={item} className="flex gap-3 text-sm">
              <CheckIcon aria-hidden className={cn("mt-0.5 size-4 shrink-0", highlighted ? "text-primary" : "text-tone-yellow")} />
              {item}
            </li>
          ))}
        </ul>
        <div className="mt-8">{cta}</div>
        {note ? <p className="mt-3 text-center text-xs text-muted-foreground">{note}</p> : null}
      </div>
    </section>
  );
}
