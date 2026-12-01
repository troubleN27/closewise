import type { ReactNode } from "react";
import { getFormatter, getTranslations } from "next-intl/server";
import { ArrowRightIcon, CrownIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ProUpgradeButton } from "@/components/billing/upgrade-dialog";
import { RevenueChart } from "@/components/dashboard/revenue-chart";
import { Sparkline } from "@/components/dashboard/sparkline";
import { CountUp } from "@/components/motion/count-up";
import { Reveal } from "@/components/motion/reveal";
import type { DashboardData } from "@/server/dashboard";
import { cn } from "@/lib/utils";
import { toneAt } from "@/lib/neon";

/** Server-rendered dashboard blocks (SPEC §8, PRD §9). */

type Props = { data: DashboardData; slug: string };

async function moneyFormatter(currency: string) {
  const format = await getFormatter();
  return (value: number) => format.number(value, { style: "currency", currency, maximumFractionDigits: 0 });
}

async function OtherCurrency({ count }: { count: number }) {
  if (!count) return null;
  const t = await getTranslations("app.dashboard");
  return <p className="text-xs text-muted-foreground">{t("otherCurrency", { count })}</p>;
}

function Bar({ value, max, className, index = 0 }: { value: number; max: number; className?: string; index?: number }) {
  const width = max > 0 ? Math.max((value / max) * 100, value > 0 ? 2 : 0) : 0;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]" aria-hidden>
      <div
        className={cn("brand-fill h-full origin-left animate-[cw-grow-x_0.9s_cubic-bezier(0.22,1,0.36,1)_both] rounded-full", className)}
        style={{ width: `${width}%`, animationDelay: `${index * 70}ms` }}
      />
    </div>
  );
}

/** Small rounded counter next to a metric (reference: the "▲ 4.8%" chip). */
function Chip({ tone = "neutral", children }: { tone?: "neutral" | "success" | "danger" | "violet" | "pink"; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-full border px-2.5 text-xs font-medium tabular-nums",
        tone === "success" && "border-success/25 bg-success/10 text-success",
        tone === "danger" && "border-destructive/25 bg-destructive/10 text-destructive",
        tone === "neutral" && "border-white/[0.08] bg-white/[0.05] text-foreground/80",
        tone === "violet" && "border-neon-violet/30 bg-neon-violet/12 text-neon-violet",
        tone === "pink" && "border-neon-pink/30 bg-neon-pink/12 text-neon-pink",
      )}
    >
      {children}
    </span>
  );
}

/** Thin colored line along the top edge of a metric card. */
function AccentLine({ color }: { color?: string }) {
  return (
    <span
      aria-hidden
      className={cn("pointer-events-none absolute inset-x-0 top-0 h-0.5 opacity-90", !color && "brand-fill")}
      style={color ? { background: color } : undefined}
    />
  );
}

const METRIC_CARD = "relative gap-3 overflow-hidden bg-card/85 [background-image:linear-gradient(160deg,rgb(255_255_255/4.5%),transparent_45%)]";

const METRIC_VALUE = "text-[clamp(1.5rem,2.1vw,1.875rem)] leading-none font-bold tracking-[-0.03em] whitespace-nowrap tabular-nums";

function MetricCard({
  title,
  value,
  currency,
  footer,
  trend,
  accent,
}: {
  title: string;
  value: number;
  currency: string;
  footer: ReactNode;
  trend?: number[];
  /** CSS color of the top line and the sparkline; the brand gradient when omitted. */
  accent?: string;
}) {
  return (
    <Card data-reveal="" className={METRIC_CARD}>
      <AccentLine color={accent} />
      <CardHeader>
        <CardDescription className="text-[0.8125rem] font-medium text-foreground/85">{title}</CardDescription>
        {trend && trend.length > 1 ? (
          <CardAction>
            <Sparkline values={trend} color={accent} className="-mt-1 h-10 w-24" />
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent className="grid gap-3">
        <CountUp value={value} format={{ style: "currency", currency, maximumFractionDigits: 0 }} className={METRIC_VALUE} />
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{footer}</div>
      </CardContent>
    </Card>
  );
}

export async function KeyMetrics({ data, slug }: Props) {
  const t = await getTranslations("app.dashboard");
  const stageTrend = data.stages.rows.map((row) => row.amount);
  const revenueTrend =
    data.pro && data.revenue.months.some((month) => month.amount > 0) ? data.revenue.months.map((month) => month.amount) : undefined;
  return (
    <Reveal stagger={0.08} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <MetricCard
        title={t("open.title")}
        value={data.open.amount}
        currency={data.currency}
        trend={stageTrend.some((value) => value > 0) ? stageTrend : undefined}
        footer={
          <>
            <Chip>{t("open.count", { count: data.open.count })}</Chip>
            <OtherCurrency count={data.open.otherCurrency} />
          </>
        }
      />
      <MetricCard
        title={t("won.title")}
        value={data.won.amount}
        currency={data.currency}
        trend={revenueTrend}
        accent="var(--neon-violet)"
        footer={
          <>
            <Chip tone={data.won.count > 0 ? "violet" : "neutral"}>{t("won.count", { count: data.won.count })}</Chip>
            <OtherCurrency count={data.won.otherCurrency} />
          </>
        }
      />
      <Card data-reveal="" className={cn(METRIC_CARD, "sm:col-span-2 xl:col-span-1")}>
        <AccentLine color="var(--neon-pink)" />
        <CardHeader>
          <CardDescription className="text-[0.8125rem] font-medium text-foreground/85">{t("tasks.title")}</CardDescription>
          <CardAction>
            <Link
              href={`/app/${slug}/tasks`}
              className="group/link inline-flex items-center gap-1 rounded-full text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {t("tasks.link")}
              <ArrowRightIcon className="size-3.5 transition-transform duration-200 group-hover/link:translate-x-0.5" aria-hidden />
            </Link>
          </CardAction>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4">
          <div className="grid gap-3">
            <CountUp value={data.tasks.today} className={METRIC_VALUE} />
            <span>
              <Chip tone={data.tasks.today > 0 ? "pink" : "neutral"}>{t("tasks.today")}</Chip>
            </span>
          </div>
          <div className="grid gap-3">
            <CountUp value={data.tasks.overdue} className={cn(METRIC_VALUE, data.tasks.overdue > 0 && "text-destructive")} />
            <span>
              <Chip tone={data.tasks.overdue > 0 ? "danger" : "neutral"}>{t("tasks.overdue")}</Chip>
            </span>
          </div>
        </CardContent>
      </Card>
    </Reveal>
  );
}

/** Column fill per stage tone: the color fading down into the card. */
const STAGE_FILL = {
  lime: "linear-gradient(180deg, color-mix(in oklab, var(--neon-lime) 85%, transparent), color-mix(in oklab, var(--neon-lime) 22%, transparent))",
  violet: "linear-gradient(180deg, color-mix(in oklab, var(--neon-violet) 90%, transparent), color-mix(in oklab, var(--neon-violet) 25%, transparent))",
  pink: "linear-gradient(180deg, color-mix(in oklab, var(--neon-pink) 88%, transparent), color-mix(in oklab, var(--neon-pink) 24%, transparent))",
  teal: "linear-gradient(180deg, #1e8a80, #12403f)",
} as const;

/**
 * Money on each stage of the pipeline as columns (reference: "Returns"): the largest stage is lit
 * with the brand gradient and labelled; the others take the neon stage tones. Screen readers get a list.
 */
export async function StageTotals({ data, isDefault }: { data: DashboardData; isDefault: boolean }) {
  const [t, format] = await Promise.all([getTranslations("app.dashboard.stages"), getFormatter()]);
  const money = (value: number) => format.number(value, { style: "currency", currency: data.currency, maximumFractionDigits: 0 });
  const compact = (value: number) =>
    format.number(value, { style: "currency", currency: data.currency, notation: "compact", maximumFractionDigits: 1 });
  const rows = data.stages.rows;
  const max = Math.max(0, ...rows.map((row) => row.amount));
  const otherCurrency = rows.reduce((sum, row) => sum + row.otherCurrency, 0);
  const empty = rows.every((row) => row.count === 0);
  const peak = max > 0 ? rows.findIndex((row) => row.amount === max) : -1;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>
          {t("description", { name: data.stages.pipeline.name })}
          {isDefault ? ` ${t("defaultHint")}` : null}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {empty ? <p className="text-sm text-muted-foreground">{t("empty")}</p> : null}
        <ul className="sr-only">
          {rows.map((row) => (
            <li key={row.stageId}>
              {row.name}, {row.probability}%: {money(row.amount)}, {t("count", { count: row.count })}
            </li>
          ))}
        </ul>
        <div aria-hidden className="-mx-1 overflow-x-auto px-1 pt-10">
          <div
            className="grid min-w-[28rem] items-end gap-3 sm:gap-6"
            style={{ gridTemplateColumns: `repeat(${Math.max(rows.length, 1)}, minmax(0, 1fr))` }}
          >
            {rows.map((row, index) => {
              const height = max > 0 ? Math.max((row.amount / max) * 100, row.amount > 0 ? 4 : 1.5) : 1.5;
              const lit = index === peak;
              return (
                <div key={row.stageId} className="grid gap-3">
                  <div className="relative flex h-48 items-end justify-center">
                    <div
                      className={cn(
                        "relative w-full max-w-14 origin-bottom animate-[cw-grow-y_0.9s_cubic-bezier(0.22,1,0.36,1)_both] rounded-t-[10px] rounded-b-[4px]",
                        lit && "brand-fill shadow-[0_0_32px_-6px_rgb(0_201_255/65%)]",
                      )}
                      style={{
                        height: `${height}%`,
                        animationDelay: `${index * 80}ms`,
                        background: lit ? undefined : STAGE_FILL[toneAt(index)],
                      }}
                    >
                      {lit ? (
                        <span className="absolute -top-9 left-1/2 -translate-x-1/2 rounded-full bg-surface-3 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-foreground tabular-nums ring-1 ring-white/10">
                          {compact(row.amount)}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <div className="grid min-w-0 justify-items-center gap-0.5 text-center">
                    <span className="max-w-full truncate text-xs font-medium text-foreground/90">{row.name}</span>
                    <span className="text-[0.6875rem] text-muted-foreground tabular-nums">
                      {compact(row.amount)} · {row.probability}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <OtherCurrency count={otherCurrency} />
      </CardContent>
    </Card>
  );
}

/**
 * Pro reports (SPEC §8). On Free `locked` is set: `data` holds fixed sample values, shown blurred
 * and inert under an "Available in Pro" call to action.
 */
export async function ProReports({ data, locked = false }: { data: DashboardData; locked?: boolean }) {
  const t = await getTranslations("app.dashboard");
  const reports = (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>{t("revenue.title")}</CardTitle>
          <CardDescription>{t("revenue.description")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2">
          {data.revenue.months.some((month) => month.amount > 0) ? (
            <RevenueChart months={data.revenue.months} currency={data.currency} />
          ) : (
            <p className="text-sm text-muted-foreground">{t("revenue.empty")}</p>
          )}
          <OtherCurrency count={data.revenue.otherCurrency} />
        </CardContent>
      </Card>
      <div className="grid gap-4">
        <Forecast data={data} />
        <Cycle data={data} />
      </div>
      <Conversion data={data} />
      <LostReasons data={data} />
      <Members data={data} />
    </div>
  );

  return (
    <section aria-labelledby="pro-reports" className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <CrownIcon className="size-4 text-[#92fe9d]" aria-hidden />
        <h2 id="pro-reports" className="text-lg font-bold tracking-[-0.02em]">
          {t("pro.title")}
        </h2>
        <Badge variant="pink">{t("pro.badge")}</Badge>
        <p className="w-full text-sm text-muted-foreground sm:w-auto">{t("pro.description")}</p>
      </div>
      {locked ? (
        <div className="relative overflow-hidden rounded-2xl">
          <div aria-hidden inert className="pointer-events-none select-none opacity-60 blur-[5px] saturate-50">
            {reports}
          </div>
          <div className="absolute inset-0 flex items-start justify-center bg-[radial-gradient(60%_60%_at_50%_45%,rgb(0_0_0/55%),rgb(0_0_0/25%))] p-4 pt-16 sm:items-center sm:pt-4">
            <div className="relative isolate grid max-w-sm justify-items-center gap-3 overflow-hidden rounded-2xl bg-surface p-7 text-center shadow-[0_40px_80px_-30px_rgb(0_0_0/90%)] ring-1 ring-white/10">
              <div aria-hidden className="glow-top pointer-events-none absolute inset-0 -z-10 opacity-80" />
              <Badge variant="outline">{t("pro.sample")}</Badge>
              <p className="text-base font-semibold">{t("pro.locked")}</p>
              <p className="text-sm text-muted-foreground">{t("pro.lockedText")}</p>
              <ProUpgradeButton label={t("pro.locked")} />
            </div>
          </div>
        </div>
      ) : (
        reports
      )}
    </section>
  );
}

async function Forecast({ data }: { data: DashboardData }) {
  const [t, money] = await Promise.all([getTranslations("app.dashboard.forecast"), moneyFormatter(data.currency)]);
  const [current, next] = data.forecast.months;
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-2xl font-bold tracking-[-0.02em] tabular-nums">{money(current.amount)}</p>
            <p className="text-sm text-muted-foreground">{t("current")}</p>
          </div>
          <div>
            <p className="text-2xl font-bold tracking-[-0.02em] tabular-nums">{money(next.amount)}</p>
            <p className="text-sm text-muted-foreground">{t("next")}</p>
          </div>
        </div>
        <OtherCurrency count={data.forecast.otherCurrency} />
      </CardContent>
    </Card>
  );
}

async function Cycle({ data }: { data: DashboardData }) {
  const t = await getTranslations("app.dashboard.cycle");
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-1">
        <p className="text-2xl font-bold tracking-[-0.02em] tabular-nums">
          {data.cycleDays === null ? t("empty") : t("value", { days: Math.round(data.cycleDays) })}
        </p>
        <p className="text-sm text-muted-foreground">
          {data.winRate === null ? t("noWinRate") : t("winRate", { value: data.winRate })}
        </p>
      </CardContent>
    </Card>
  );
}

async function Conversion({ data }: { data: DashboardData }) {
  const t = await getTranslations("app.dashboard.conversion");
  const { conversion } = data;
  const steps = [
    ...conversion.stages.map((row) => ({ key: row.stageId, name: row.name, count: row.reached, rate: row.rate, won: false })),
    { key: "won", name: t("won"), count: conversion.won.count, rate: conversion.won.rate, won: true },
  ];
  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description", { name: data.stages.pipeline.name })}</CardDescription>
      </CardHeader>
      <CardContent>
        {conversion.total === 0 ? (
          <p className="text-sm text-muted-foreground">{t("empty")}</p>
        ) : (
          <ol className="grid gap-3">
            {steps.map((step, index) => (
              <li key={step.key} className="grid gap-1.5">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className={cn("min-w-0 truncate font-medium", step.won && "text-success")}>{step.name}</span>
                  <span className="shrink-0 tabular-nums">{t("reached", { count: step.count })}</span>
                </div>
                <Bar value={step.count} max={conversion.total} index={index} className={step.won ? "bg-success [background-image:none]" : undefined} />
                {index > 0 && step.rate !== null ? (
                  <p className="text-xs text-muted-foreground">{t("ofPrevious", { value: step.rate })}</p>
                ) : null}
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

async function LostReasons({ data }: { data: DashboardData }) {
  const [t, tReasons] = await Promise.all([getTranslations("app.dashboard.lostReasons"), getTranslations("app.deals.lostReasons")]);
  const max = Math.max(0, ...data.lostReasons.map((row) => row.count));
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        {data.lostReasons.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("empty")}</p>
        ) : (
          <ul className="grid gap-3">
            {data.lostReasons.map((row, index) => (
              <li key={row.reason} className="grid gap-1.5">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate font-medium">{tReasons(row.reason)}</span>
                  <span className="shrink-0 tabular-nums">{row.count}</span>
                </div>
                <Bar value={row.count} max={max} index={index} className="bg-destructive [background-image:none]" />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

async function Members({ data }: { data: DashboardData }) {
  const [t, money] = await Promise.all([getTranslations("app.dashboard.members"), moneyFormatter(data.currency)]);
  return (
    <Card className="lg:col-span-3">
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("member")}</TableHead>
              <TableHead className="text-right">{t("won")}</TableHead>
              <TableHead className="text-right">{t("lost")}</TableHead>
              <TableHead className="text-right">{t("winRate")}</TableHead>
              <TableHead className="text-right">{t("open")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.members.map((row) => (
              <TableRow key={row.userId}>
                <TableCell className="font-medium">{row.name}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {money(row.wonAmount)} <span className="text-muted-foreground">· {row.won}</span>
                </TableCell>
                <TableCell className="text-right tabular-nums">{row.lost}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {row.winRate === null ? t("none") : `${row.winRate}%`}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {money(row.openAmount)} <span className="text-muted-foreground">· {row.open}</span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
