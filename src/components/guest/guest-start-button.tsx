"use client";

import { useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { startGuestSession } from "@/server/guest-actions";
import { cn } from "@/lib/utils";

type Props = {
  variant?: "outline" | "secondary" | "default";
  size?: "default" | "lg";
  className?: string;
};

/**
 * «Try without signing up» (guest access SPEC §2). On success the Server Action redirects
 * into the new guest workspace; when today's guest sign-ins are used up it offers sign-up.
 */
export function GuestStartButton({ variant = "outline", size = "lg", className }: Props) {
  const t = useTranslations("guest");
  const tErrors = useTranslations("errors");
  const locale = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function start() {
    startTransition(async () => {
      const result = await startGuestSession(locale);
      if (!result || result.ok) return;
      if (result.error === "GUEST_LIMIT") {
        toast.error(tErrors("GUEST_LIMIT"), {
          action: { label: t("limitAction"), onClick: () => router.push(`/${locale}/sign-up`) },
        });
        return;
      }
      toast.error(tErrors("generic"));
    });
  }

  return (
    <Button type="button" variant={variant} size={size} className={cn(className)} onClick={start} disabled={pending} aria-busy={pending}>
      {pending ? <Spinner /> : null}
      {pending ? t("starting") : t("start")}
    </Button>
  );
}

/** The short line under the button: what the visitor gets. */
export function GuestStartCaption({ className }: { className?: string }) {
  const t = useTranslations("guest");
  return <p className={cn("text-sm text-muted-foreground", className)}>{t("caption")}</p>;
}
