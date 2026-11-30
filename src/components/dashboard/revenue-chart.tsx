"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";

type Props = { months: { month: string; amount: number }[]; currency: string };

/**
 * Revenue of won deals per month (SPEC §8). A glowing gradient line over a fading fill
 * (reference: "Sales Analytics").
 */
export function RevenueChart({ months, currency }: Props) {
  const t = useTranslations("app.dashboard.revenue");
  const format = useFormatter();
  const reducedMotion = useReducedMotion();
  const config = { amount: { label: t("amount"), color: "var(--chart-1)" } } satisfies ChartConfig;
  const monthLabel = (key: string, month: "short" | "long") =>
    format.dateTime(new Date(`${key}-01T00:00:00Z`), { month, year: month === "long" ? "numeric" : undefined, timeZone: "UTC" });
  const money = (value: number, compact = false) =>
    format.number(value, { style: "currency", currency, maximumFractionDigits: 0, notation: compact ? "compact" : "standard" });

  return (
    <ChartContainer config={config} className="aspect-auto h-64 w-full">
      <AreaChart data={months} margin={{ left: 4, right: 12, top: 12 }} accessibilityLayer>
        <defs>
          <linearGradient id="revenue-stroke" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="#92fe9d" />
            <stop offset="100%" stopColor="#00c9ff" />
          </linearGradient>
          <linearGradient id="revenue-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#2ee6c8" stopOpacity={0.28} />
            <stop offset="100%" stopColor="#2ee6c8" stopOpacity={0} />
          </linearGradient>
          <filter id="revenue-glow" x="-10%" y="-30%" width="120%" height="160%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <CartesianGrid vertical={false} stroke="rgb(255 255 255 / 6%)" />
        <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={10} tickFormatter={(key) => monthLabel(key, "short")} />
        <YAxis tickLine={false} axisLine={false} width={72} tickFormatter={(value: number) => money(value, true)} />
        <ChartTooltip
          cursor={{ stroke: "rgb(255 255 255 / 18%)", strokeDasharray: "4 4" }}
          content={
            <ChartTooltipContent
              labelFormatter={(_, payload) => monthLabel(String(payload?.[0]?.payload?.month ?? ""), "long")}
              formatter={(value) => <span className="font-medium tabular-nums">{money(Number(value))}</span>}
            />
          }
        />
        <Area
          dataKey="amount"
          type="monotone"
          stroke="url(#revenue-stroke)"
          strokeWidth={2.5}
          fill="url(#revenue-fill)"
          filter="url(#revenue-glow)"
          activeDot={{ r: 5, fill: "#00c9ff", stroke: "#000", strokeWidth: 2 }}
          isAnimationActive={!reducedMotion}
          animationDuration={1400}
          animationEasing="ease-out"
        />
      </AreaChart>
    </ChartContainer>
  );
}
