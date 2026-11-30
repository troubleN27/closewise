"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

type Props = { months: { month: string; amount: number }[]; currency: string };

/** Revenue of won deals per month (SPEC §8). */
export function RevenueChart({ months, currency }: Props) {
  const t = useTranslations("app.dashboard.revenue");
  const format = useFormatter();
  const config = { amount: { label: t("amount"), color: "var(--chart-1)" } } satisfies ChartConfig;
  const monthLabel = (key: string, month: "short" | "long") =>
    format.dateTime(new Date(`${key}-01T00:00:00Z`), { month, year: month === "long" ? "numeric" : undefined, timeZone: "UTC" });
  const money = (value: number, compact = false) =>
    format.number(value, { style: "currency", currency, maximumFractionDigits: 0, notation: compact ? "compact" : "standard" });

  return (
    <ChartContainer config={config} className="aspect-auto h-64 w-full">
      <BarChart data={months} margin={{ left: 4, right: 4, top: 8 }} accessibilityLayer>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} tickFormatter={(key) => monthLabel(key, "short")} />
        <YAxis tickLine={false} axisLine={false} width={80} tickFormatter={(value: number) => money(value, true)} />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              labelFormatter={(_, payload) => monthLabel(String(payload?.[0]?.payload?.month ?? ""), "long")}
              formatter={(value) => (
                <span className="font-mono font-medium tabular-nums">{money(Number(value))}</span>
              )}
            />
          }
        />
        <Bar dataKey="amount" fill="var(--color-amount)" radius={4} />
      </BarChart>
    </ChartContainer>
  );
}
