import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CheckIcon, ChevronDownIcon, MinusIcon } from "lucide-react";
import { toLocale } from "@/i18n/routing";
import { PricingPlans } from "@/components/marketing/pricing-plans";
import { PLANS, TRIAL_DAYS } from "@/lib/plans";
import { marketingMetadata } from "@/lib/seo";
import { getSession } from "@/server/session";

type Faq = { q: string; a: string };
type Cell = string | boolean;
type CompareRow = "members" | "contacts" | "pipelines" | "openDeals" | "records" | "dashboard" | "export" | "import" | "trial";

export async function generateMetadata({ params }: PageProps<"/[locale]/pricing">): Promise<Metadata> {
  const locale = toLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "pricing" });
  return marketingMetadata({ locale, path: "/pricing", title: t("metaTitle"), description: t("metaDescription") });
}

export default async function PricingPage({ params }: PageProps<"/[locale]/pricing">) {
  const locale = toLocale((await params).locale);
  setRequestLocale(locale);
  const [t, session] = await Promise.all([getTranslations("pricing"), getSession()]);
  const limit = (value: number) => (Number.isFinite(value) ? value.toLocaleString(locale) : t("compare.unlimited"));

  const rows: Array<{ key: CompareRow; free: Cell; pro: Cell }> = [
    { key: "members", free: limit(PLANS.free.members), pro: limit(PLANS.pro.members) },
    { key: "contacts", free: limit(PLANS.free.contacts), pro: limit(PLANS.pro.contacts) },
    { key: "pipelines", free: limit(PLANS.free.pipelines), pro: limit(PLANS.pro.pipelines) },
    { key: "openDeals", free: limit(PLANS.free.openDeals), pro: limit(PLANS.pro.openDeals) },
    { key: "records", free: true, pro: true },
    { key: "dashboard", free: t("compare.basicDashboard"), pro: t("compare.fullDashboard") },
    { key: "export", free: true, pro: true },
    { key: "import", free: PLANS.free.csvImport, pro: PLANS.pro.csvImport },
    { key: "trial", free: false, pro: t("compare.trialDays", { days: TRIAL_DAYS }) },
  ];

  const cell = (value: Cell) =>
    typeof value === "string" ? (
      value
    ) : value ? (
      <CheckIcon className="size-4 text-primary" aria-label={t("compare.included")} />
    ) : (
      <MinusIcon className="size-4 text-muted-foreground" aria-label={t("compare.notIncluded")} />
    );

  return (
    <div className="mx-auto max-w-5xl px-4 pt-12 pb-16 sm:px-6 sm:pt-20 sm:pb-24">
      <h1 className="max-w-3xl text-4xl leading-[1.05] font-semibold tracking-[-0.03em] text-balance sm:text-6xl">
        {t("title")}
      </h1>
      <p className="mt-5 max-w-2xl text-lg text-muted-foreground">{t("subtitle")}</p>

      <div className="mt-10">
        <PricingPlans ctaHref={session ? "/app" : "/sign-up"} />
      </div>

      <section className="mt-20">
        <h2 className="text-2xl font-semibold tracking-tight">{t("compare.title")}</h2>
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b text-muted-foreground">
                <th scope="col" className="py-3 pr-4 font-medium">{t("compare.feature")}</th>
                <th scope="col" className="w-1/4 py-3 pr-4 font-medium">{t("free.name")}</th>
                <th scope="col" className="w-1/4 py-3 font-medium text-primary">{t("pro.name")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key} className="border-b">
                  <th scope="row" className="py-3 pr-4 font-normal">{t(`compare.rows.${row.key}`)}</th>
                  <td className="py-3 pr-4 tabular-nums">{cell(row.free)}</td>
                  <td className="py-3 tabular-nums">{cell(row.pro)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-20 max-w-3xl">
        <h2 className="text-2xl font-semibold tracking-tight">{t("faq.title")}</h2>
        <div className="mt-6 divide-y border-y">
          {(t.raw("faq.items") as Faq[]).map((item) => (
            <details key={item.q} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-sm py-4 font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
                {item.q}
                <ChevronDownIcon aria-hidden className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
              </summary>
              <p className="pb-5 text-muted-foreground">{item.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
