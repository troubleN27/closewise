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
          ? "flex min-h-svh flex-col items-center justify-center gap-4 px-4 text-center"
          : "flex flex-1 flex-col items-center justify-center gap-4 px-4 py-24 text-center"
      }
    >
      <TriangleAlertIcon className="size-10 text-warning" aria-hidden />
      <h1 className="text-xl font-semibold">{t("title")}</h1>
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
