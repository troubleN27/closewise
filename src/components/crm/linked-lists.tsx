import type { ReactNode } from "react";
import { getFormatter, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { DealStatusBadge } from "@/components/crm/deals-view";
import type { LinkedDeal } from "@/server/related";

/** Deals of a contact or company card with a "New deal" action. */
export async function LinkedDeals({ slug, deals, action }: { slug: string; deals: LinkedDeal[]; action?: ReactNode }) {
  const [t, format] = await Promise.all([getTranslations("app.card"), getFormatter()]);
  return (
    <div className="grid gap-3">
      {action ? <div className="flex justify-end">{action}</div> : null}
      {deals.length === 0 ? (
        <p className="py-6 text-sm text-muted-foreground">{t("noDeals")}</p>
      ) : (
        <ul className="divide-y divide-white/[0.05] overflow-hidden rounded-2xl bg-card ring-1 ring-white/[0.07]">
          {deals.map((deal) => (
            <li key={deal.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3 text-sm">
              <Link href={`/app/${slug}/deals/${deal.id}`} className="min-w-0 flex-1 truncate font-medium hover:underline">
                {deal.title}
              </Link>
              {deal.stageName && deal.status === "open" ? <span className="text-muted-foreground">{deal.stageName}</span> : null}
              <span className="tabular-nums">
                {format.number(Number(deal.amount), { style: "currency", currency: deal.currency, maximumFractionDigits: 0 })}
              </span>
              <DealStatusBadge status={deal.status} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
