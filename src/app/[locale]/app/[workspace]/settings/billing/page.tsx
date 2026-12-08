import { toneAt } from "@/lib/tones";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { toLocale } from "@/i18n/routing";
import { PortalButton, UpgradePanel } from "@/components/billing/billing-buttons";
import { CheckoutStatus } from "@/components/billing/checkout-status";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { can, requireWorkspacePage } from "@/lib/access";
import { getUsage } from "@/lib/limits";
import { hasLiveSubscription, LIMIT_KINDS, PAST_DUE_GRACE_DAYS, PLANS } from "@/lib/plans";
import { isStripeConfigured } from "@/lib/stripe";
import { TIME_ZONE_COOKIE, toTimeZone } from "@/lib/timezone";
import { cn } from "@/lib/utils";
import { getBillingState } from "@/server/billing";
import { CreditCardIcon } from "lucide-react";

const TEST_CARD_NUMBER = "4242 4242 4242 4242";

/** Guest access: Stripe test mode accepts this card, so a guest can try the Pro upgrade. */
async function GuestTestCard() {
  const t = await getTranslations("guest");
  return (
    <div className="mb-4 flex items-start gap-3 rounded-xl border border-white/[0.08] bg-surface-2 p-3.5 text-sm" data-testid="guest-test-card">
      <CreditCardIcon className="mt-0.5 size-4 shrink-0 text-[#92fe9d]" aria-hidden />
      <div className="grid gap-0.5">
        <p className="font-medium">{t("testCardTitle")}</p>
        <p className="text-muted-foreground">
          {t("testCard", { number: TEST_CARD_NUMBER })}
        </p>
      </div>
    </div>
  );
}

const DAY_MS = 24 * 60 * 60 * 1000;


/** Diagonal hatching over an unlimited bar (the tone shows through the gaps). */
const UNLIMITED_HATCH = "repeating-linear-gradient(135deg, rgb(0 0 0 / 55%) 0 5px, transparent 5px 10px)";

/** Usage bars after the first one take the extra tones (flat; the first one is the brand). */
const USAGE_FILL = { yellow: "tone-fill-yellow", blue: "tone-fill-blue", red: "tone-fill-red", purple: "tone-fill-purple", brand: "brand-fill" } as const;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/app/[workspace]/settings/billing">): Promise<Metadata> {
  const t = await getTranslations({ locale: toLocale((await params).locale), namespace: "app.settings.tabs" });
  return { title: t("billing") };
}

/** "Plan & billing" (SPEC §7.6), owner only. */
export default async function BillingPage({
  params,
  searchParams,
}: PageProps<"/[locale]/app/[workspace]/settings/billing">) {
  const { locale: rawLocale, workspace: slug } = await params;
  const locale = toLocale(rawLocale);
  setRequestLocale(locale);
  const ctx = await requireWorkspacePage(locale, slug);
  if (!can(ctx.role, "billing.manage")) notFound();

  const [t, tApp] = await Promise.all([getTranslations("app.billing"), getTranslations("app")]);
  const [billing, usage, cookieStore, query] = await Promise.all([
    getBillingState(ctx.organizationId),
    getUsage(ctx.organizationId),
    cookies(),
    searchParams,
  ]);
  const timeZone = toTimeZone(cookieStore.get(TIME_ZONE_COOKIE)?.value);
  const formatDate = (date: Date) => new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone }).format(date);

  const checkout = query.checkout === "success" || query.checkout === "canceled" ? query.checkout : null;
  const live = hasLiveSubscription(billing.status);
  const isPro = ctx.plan === "pro";
  const statusKey = (billing.status && live) || billing.status === "canceled" ? billing.status : "free";
  const statusLabel = t.has(`status.${statusKey}` as "status.free") ? t(`status.${statusKey}` as "status.free") : statusKey;

  let detail: string | null = null;
  if (billing.status === "past_due" && billing.pastDueSince) {
    detail = t("pastDue", { date: formatDate(new Date(billing.pastDueSince.getTime() + PAST_DUE_GRACE_DAYS * DAY_MS)) });
  } else if (live && billing.cancelAtPeriodEnd && billing.currentPeriodEnd) {
    detail = t("cancels", { date: formatDate(billing.currentPeriodEnd) });
  } else if (billing.status === "trialing" && billing.trialEnd) {
    detail = t("trialEnds", { date: formatDate(billing.trialEnd) });
  } else if (billing.status === "active" && billing.currentPeriodEnd) {
    detail = t("renews", { date: formatDate(billing.currentPeriodEnd) });
  }

  const limits = PLANS[ctx.plan];

  return (
    <>
      {checkout ? <CheckoutStatus outcome={checkout} active={checkout === "success" ? live : false} /> : null}

      <Card>
        <CardHeader>
          <CardTitle>{t("current")}</CardTitle>
          <CardDescription>{t("description")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {isPro ? (
              <span className="brand-fill rounded-lg px-2.5 py-0.5 text-2xl font-bold text-black">{tApp("plan.pro")}</span>
            ) : (
              <span className="text-2xl font-semibold">{tApp("plan.free")}</span>
            )}
            <Badge variant={billing.status === "past_due" ? "destructive" : "secondary"}>{statusLabel}</Badge>
            {live && billing.interval ? (
              <span className="text-sm text-muted-foreground">
                {t("intervalLabel", { interval: t(`interval.${billing.interval}`) })}
              </span>
            ) : null}
          </div>
          {detail ? <p className="text-sm">{detail}</p> : null}
          {billing.hasCustomer ? (
            <div className="grid gap-2">
              <PortalButton slug={ctx.slug} label={t("manage")} />
              <p className="text-sm text-muted-foreground">{t("manageHint")}</p>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("usage.title")}</CardTitle>
          <CardDescription>{t("usage.description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-4 sm:grid-cols-2">
            {LIMIT_KINDS.map((kind, index) => {
              const limit = limits[kind];
              const used = usage[kind];
              const finite = Number.isFinite(limit);
              const ratio = finite ? Math.min(1, used / limit) : 0;
              const over = finite && used >= limit;
              return (
                <li key={kind} className="grid gap-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium">{t(`usage.${kind}`)}</span>
                    <span className={cn("tabular-nums", over ? "text-warning" : "text-muted-foreground")}>
                      {finite ? t("usage.of", { used, limit }) : t("usage.unlimited", { used })}
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={t(`usage.${kind}`)}
                    aria-valuemin={0}
                    aria-valuemax={finite ? limit : undefined}
                    aria-valuenow={used}
                    className="h-2 overflow-hidden rounded-full bg-white/[0.06]"
                  >
                    <div
                      className={cn("h-full origin-left animate-[cw-grow-x_0.9s_cubic-bezier(0.22,1,0.36,1)_both] rounded-full", over ? "bg-warning" : index === 0 ? "brand-fill" : USAGE_FILL[toneAt(index)])}
                      style={
                        finite
                          ? { width: `${Math.max(ratio * 100, used > 0 ? 4 : 0)}%` }
                          : // No limit: the full bar in the bright tone, hatched so it never reads as "full".
                            { width: "100%", backgroundImage: UNLIMITED_HATCH }
                      }
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      {!live ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {t("pro.title")} <Badge variant="brand">{tApp("plan.pro")}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {ctx.isGuest ? <GuestTestCard /> : null}
            {isStripeConfigured() ? (
              <UpgradePanel slug={ctx.slug} trialAvailable={!billing.trialUsed} />
            ) : (
              <p className="text-sm text-muted-foreground">{t("unavailable")}</p>
            )}
          </CardContent>
        </Card>
      ) : null}
    </>
  );
}
