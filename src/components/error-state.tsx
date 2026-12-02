"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { TriangleAlertIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

/** Shared UI of the error boundaries: what happened, a retry and a way out. */
export function ErrorState({
  error,
  retry,
  homeHref,
  fullScreen = false,
}: {
  error: Error & { digest?: string };
  retry: () => void;
  homeHref: string;
  fullScreen?: boolean;
}) {
  const t = useTranslations("errorPage");

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main
      role="alert"
      className={
        fullScreen
          ? "relative isolate flex min-h-svh flex-col items-center justify-center gap-4 px-4 text-center"
          : "relative isolate flex flex-1 flex-col items-center justify-center gap-4 px-4 py-24 text-center"
      }
    >
      <div aria-hidden className="glow-top pointer-events-none absolute inset-x-0 top-0 -z-10 h-[26rem]" />
      <span className="flex size-16 items-center justify-center rounded-2xl bg-surface-2 shadow-[0_0_48px_-12px_rgb(255_214_10/50%)] ring-1 ring-white/10">
        <TriangleAlertIcon className="size-7 text-warning" aria-hidden />
      </span>
      <h1 className="mt-2 text-2xl font-bold tracking-[-0.02em]">{t("title")}</h1>
      <p className="max-w-sm text-sm text-muted-foreground">{t("text")}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={() => retry()}>{t("retry")}</Button>
        <Button asChild variant="outline">
          <Link href={homeHref}>{t("home")}</Link>
        </Button>
      </div>
      {error.digest ? <p className="text-xs text-muted-foreground">{t("code", { code: error.digest })}</p> : null}
    </main>
  );
}
