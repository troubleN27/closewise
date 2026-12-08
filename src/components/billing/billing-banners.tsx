import { AlertTriangleIcon, CrownIcon, EyeIcon, TimerIcon } from "lucide-react";
import { GuestSignUpButton } from "@/components/app/guest-sign-up-button";
import { getTranslations } from "next-intl/server";
import { PortalButton } from "@/components/billing/billing-buttons";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { WorkspaceContext } from "@/lib/access";
import { can } from "@/lib/permissions";
import { daysLeft } from "@/lib/plans";
import { guestHoursLeft } from "@/lib/guest";
import type { BillingState } from "@/server/billing";
import { cn } from "@/lib/utils";

function Banner({
  tone,
  icon,
  children,
  action,
}: {
  tone: "info" | "warning";
  icon: React.ReactNode;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div
      role={tone === "warning" ? "alert" : "status"}
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-4 py-2.5 text-sm md:px-7",
        tone === "warning"
          ? "border-warning/20 bg-warning/[0.07]"
          : "border-white/[0.06] bg-[linear-gradient(90deg,rgb(146_254_157/9%),rgb(0_201_255/6%)_45%,transparent)]",
      )}
    >
      <span className="flex min-w-0 flex-1 items-start gap-2">
        {icon}
        <span>{children}</span>
      </span>
      {action}
    </div>
  );
}

/**
 * App-wide banners (SPEC §7.6): guest access time left, trial days left, payment problem,
 * read-only mode.
 */
export async function BillingBanners({ ctx, billing }: { ctx: WorkspaceContext; billing: BillingState }) {
  const t = await getTranslations("app.banners");
  const tGuest = await getTranslations("guest");
  const isOwner = can(ctx.role, "billing.manage");
  const billingHref = `/app/${ctx.slug}/settings/billing`;
  const banners: React.ReactNode[] = [];

  if (ctx.isGuest) {
    const hours = ctx.guestExpiresAt ? guestHoursLeft(ctx.guestExpiresAt) : 0;
    banners.push(
      <Banner
        key="guest"
        tone="info"
        icon={<TimerIcon className="mt-0.5 size-4 shrink-0 text-[#92fe9d]" aria-hidden />}
        action={<GuestSignUpButton label={tGuest("createAccount")} />}
      >
        {hours > 0 ? tGuest("banner", { hours }) : tGuest("bannerSoon")}
      </Banner>,
    );
  }

  if (billing.status === "past_due") {
    banners.push(
      <Banner
        key="past-due"
        tone="warning"
        icon={<AlertTriangleIcon className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />}
        action={isOwner ? <PortalButton slug={ctx.slug} label={t("updateCard")} size="sm" /> : undefined}
      >
        {isOwner ? t("pastDue") : t("pastDueMember")}
      </Banner>,
    );
  } else if (billing.status === "trialing" && billing.trialEnd && !billing.cancelAtPeriodEnd) {
    banners.push(
      <Banner
        key="trial"
        tone="info"
        icon={<CrownIcon className="mt-0.5 size-4 shrink-0 text-[#92fe9d]" aria-hidden />}
        action={
          isOwner ? (
            <Button asChild size="sm" variant="outline">
              <Link href={billingHref}>{t("trialAction")}</Link>
            </Button>
          ) : undefined
        }
      >
        {t("trial", { days: daysLeft(billing.trialEnd) })}
      </Banner>,
    );
  }

  if (ctx.readOnly) {
    banners.push(
      <Banner key="read-only" tone="warning" icon={<EyeIcon className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />}>
        {t("readOnly")}
      </Banner>,
    );
  }

  return banners.length > 0 ? <>{banners}</> : null;
}
