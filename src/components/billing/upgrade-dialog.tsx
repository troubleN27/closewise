"use client";

import { SparklesIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Link } from "@/i18n/navigation";
import { useAuthErrorMessage } from "@/lib/auth-errors";
import { LIMIT_KINDS, PLANS, type LimitKind } from "@/lib/plans";

/** Why the upgrade dialog opened: a reached Free limit or a Pro-only feature. */
export type UpgradeReason = LimitKind | "csvImport" | "advancedReports";

type UpgradeContextValue = { openUpgrade: (reason: UpgradeReason) => void };

const UpgradeContext = createContext<UpgradeContextValue | null>(null);

/** Upgrade prompts for the whole workspace (PRD §10): the owner gets a link to billing, others a hint. */
export function UpgradeProvider({
  slug,
  isOwner,
  children,
}: {
  slug: string;
  isOwner: boolean;
  children: React.ReactNode;
}) {
  const t = useTranslations("app.billing.upgrade");
  const [reason, setReason] = useState<UpgradeReason | null>(null);
  const openUpgrade = useCallback((next: UpgradeReason) => setReason(next), []);
  const value = useMemo(() => ({ openUpgrade }), [openUpgrade]);

  const isLimit = reason !== null && (LIMIT_KINDS as readonly string[]).includes(reason);

  return (
    <UpgradeContext.Provider value={value}>
      {children}
      <Dialog open={reason !== null} onOpenChange={(open) => !open && setReason(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <SparklesIcon className="size-5 text-primary" aria-hidden />
              {isLimit ? t("limitTitle") : t("featureTitle")}
            </DialogTitle>
            <DialogDescription>
              {reason
                ? isLimit
                  ? t(`limits.${reason as LimitKind}`, { count: PLANS.free[reason as LimitKind] as number })
                  : t(`features.${reason as "csvImport" | "advancedReports"}`)
                : null}
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">{isOwner ? t("ownerHint") : t("askOwner")}</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReason(null)}>
              {t("close")}
            </Button>
            {isOwner ? (
              <Button asChild onClick={() => setReason(null)}>
                <Link href={`/app/${slug}/settings/billing`}>{t("upgrade")}</Link>
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </UpgradeContext.Provider>
  );
}

/** Opens the upgrade dialog (no-op outside a workspace). */
export function useUpgrade() {
  return useContext(UpgradeContext)?.openUpgrade ?? (() => {});
}

type FailedResult = { error: string; details?: { limit?: string } };

/**
 * Shows a failed Server Action result: a reached limit opens the upgrade dialog,
 * any other code becomes a translated toast.
 */
export function useActionError() {
  const errorMessage = useAuthErrorMessage();
  const upgrade = useContext(UpgradeContext);
  return useCallback(
    (result: FailedResult) => {
      const limit = result.details?.limit;
      if (upgrade && result.error === "LIMIT_REACHED" && limit && (LIMIT_KINDS as readonly string[]).includes(limit)) {
        upgrade.openUpgrade(limit as LimitKind);
        return;
      }
      if (upgrade && result.error === "PRO_REQUIRED") {
        upgrade.openUpgrade("csvImport");
        return;
      }
      toast.error(errorMessage({ code: result.error }));
    },
    [errorMessage, upgrade],
  );
}

/** Button that opens the upgrade dialog for a Pro-only feature. */
export function ProUpgradeButton({ label, reason = "advancedReports" }: { label: string; reason?: UpgradeReason }) {
  const openUpgrade = useUpgrade();
  return (
    <Button onClick={() => openUpgrade(reason)}>
      <SparklesIcon aria-hidden />
      {label}
    </Button>
  );
}