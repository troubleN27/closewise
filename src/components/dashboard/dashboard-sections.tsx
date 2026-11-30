import type { ReactNode } from "react";
import { getFormatter, getTranslations } from "next-intl/server";
import { ArrowRightIcon, SparklesIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ProUpgradeButton } from "@/components/billing/upgrade-dialog";
import { RevenueChart } from "@/components/dashboard/revenue-chart";
import type { DashboardData } from "@/server/dashboard";
import { cn } from "@/lib/utils";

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

function Bar({ value, max, className }: { value: number; max: number; className?: string }) {
  const width = max > 0 ? Math.max((value / max) * 100, value > 0 ? 2 : 0) : 0;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
      <div className={cn("h-full rounded-full bg-brand", className)} style={{ width: `${width}%` }} />
    </div>
  );
}

function Metric({ title, value, hint, children }: { title: string; value: string; hint?: string; children?: ReactNode }) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription>{title}</CardDescription>
        <CardTitle className="text-2xl font-semibold tabular-nums">{value}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-1">
        {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
        {children}
      </CardContent>
    </Card>
  );
}

export async function KeyMetrics({ data, slug }: Props) {
  const [t, money] = await Promise.all([getTranslations("app.dashboard"), moneyFormatter(data.currency)]);
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <Metric title={t("open.title")} value={money(data.open.amount)} hint={t("open.count", { count: data.open.count })}>
        <OtherCurrency count={data.open.otherCurrency} />
      </Metric>
      <Metric title={t("won.title")} value={money(data.won.amount)} hint={t("won.count", { count: data.won.count })}>
        <OtherCurrency count={data.won.otherCurrency} />
      </Metric>
      <Card size="sm" className="sm:col-span-2 xl:col-span-1">
        <CardHeader>
          <CardDescription>{t("tasks.title")}</CardDescription>
          <CardAction>
            <Link
              href={`/app/${slug}/tasks`}
              className="inline-flex items-center gap-1 rounded-sm text-sm text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {t("tasks.link")}
              <ArrowRightIcon className="size-3.5" aria-hidden />
            </Link>
          </CardAction>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-2xl font-semibold tabular-nums">{data.tasks.today}</p>
            <p className="text-sm text-muted-foreground">{t("tasks.today")}</p>
          </div>
          <div>
            <p className={cn("text-2xl font-semibold tabular-nums", data.tasks.overdue > 0 && "text-destructive")}>
              {data.tasks.overdue}
            </p>
            <p className="text-sm text-muted-foreground">{t("tasks.overdue")}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export async function StageTotals({ data, isDefault }: { data: DashboardData; isDefault: boolean }) {
  const [t, money] = await Promise.all([getTranslations("app.dashboard.stages"), moneyFormatter(data.currency)]);
  const rows = data.stages.rows;
  const max = Math.max(0, ...rows.map((row) => row.amount));
  const otherCurrency = rows.reduce((sum, row) => sum + row.otherCurrency, 0);
  const empty = rows.every((row) => row.count === 0);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>
          {t("description", { name: data.stages.pipeline.name })}
          {isDefault ? ` ${t("defaultHint")}` : null}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {empty ? <p className="text-sm text-muted-foreground">{t("empty")}</p> : null}
        <ul className="grid gap-3">
          {rows.map((row) => (
            <li key={row.stageId} className="grid gap-1.5">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate font-medium">
                  {row.name} <span className="font-normal text-muted-foreground">· {row.probability}%</span>
                </span>
                <span className="shrink-0 tabular-nums">
                  {money(row.amount)} <span className="text-muted-foreground">· {t("count", { count: row.count })}</span>
                </span>
              </div>
              <Bar value={row.amount} max={max} />
            </li>
          ))}
        </ul>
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
        <SparklesIcon className="size-4 text-brand" aria-hidden />
        <h2 id="pro-reports" className="text-base font-semibold">
          {t("pro.title")}
        </h2>
        <Badge variant="secondary">{t("pro.badge")}</Badge>
        <p className="w-full text-sm text-muted-foreground sm:w-auto">{t("pro.description")}</p>
      </div>
      {locked ? (
        <div className="relative overflow-hidden rounded-xl">
          <div aria-hidden inert className="pointer-events-none select-none blur-[6px] saturate-50">
            {reports}
          </div>
          <div className="absolute inset-0 flex items-start justify-center bg-background/40 p-4 pt-16 sm:items-center sm:pt-4">
            <div className="grid max-w-sm justify-items-center gap-3 rounded-xl border bg-card p-6 text-center shadow-lg">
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
            <p className="text-xl font-semibold tabular-nums">{money(current.amount)}</p>
            <p className="text-sm text-muted-foreground">{t("current")}</p>
          </div>
          <div>
            <p className="text-xl font-semibold tabular-nums">{money(next.amount)}</p>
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
        <p className="text-xl font-semibold tabular-nums">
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
                <Bar value={step.count} max={conversion.total} className={step.won ? "bg-success" : undefined} />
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
            {data.lostReasons.map((row) => (
              <li key={row.reason} className="grid gap-1.5">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate font-medium">{tReasons(row.reason)}</span>
                  <span className="shrink-0 tabular-nums">{row.count}</span>
                </div>
                <Bar value={row.count} max={max} className="bg-destructive" />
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
