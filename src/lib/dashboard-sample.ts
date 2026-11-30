import type { DashboardData } from "@/server/dashboard";

/**
 * Fixed sample values for the Pro reports shown blurred on Free (SPEC §8). No workspace data is
 * used except the currency, month labels and stage names, so nothing real is revealed.
 */
export function withSampleProReports(data: DashboardData): DashboardData {
  const revenue = [42, 55, 38, 61, 70, 58, 77, 82, 69, 90, 96, 104];
  const reached = [40, 31, 22, 15, 11];
  const stages = data.stages.rows;
  return {
    ...data,
    revenue: {
      months: data.revenue.months.map((month, index) => ({ month: month.month, amount: revenue[index % revenue.length] * 1000 })),
      otherCurrency: 0,
    },
    forecast: {
      months: data.forecast.months.map((month, index) => ({ month: month.month, amount: index === 0 ? 48_500 : 36_200 })),
      otherCurrency: 0,
    },
    cycleDays: 23,
    winRate: 0.42,
    lost: 7,
    conversion: {
      total: 48,
      stages: stages.map((stage, index) => {
        const value = reached[Math.min(index, reached.length - 1)];
        const previous = index === 0 ? 48 : reached[Math.min(index - 1, reached.length - 1)];
        return { stageId: stage.stageId, name: stage.name, reached: value, rate: value / previous };
      }),
      won: { count: 9, rate: 9 / reached[Math.min(stages.length - 1, reached.length - 1)] },
    },
    lostReasons: [
      { reason: "price", count: 4 },
      { reason: "competitor", count: 2 },
      { reason: "no_response", count: 1 },
    ],
    members: [
      { userId: "sample-1", name: "Alex", won: 9, wonAmount: 64_000, lost: 3, open: 12, openAmount: 81_000, winRate: 0.75 },
      { userId: "sample-2", name: "Maria", won: 6, wonAmount: 41_000, lost: 4, open: 9, openAmount: 52_000, winRate: 0.6 },
      { userId: "sample-3", name: "Sam", won: 3, wonAmount: 18_500, lost: 2, open: 5, openAmount: 23_000, winRate: 0.6 },
    ],
  };
}
