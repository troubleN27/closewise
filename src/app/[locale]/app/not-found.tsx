import { getTranslations } from "next-intl/server";
import { SearchXIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

export default async function WorkspaceNotFound() {
  const t = await getTranslations("app.notFound");
  return (
    <main className="relative isolate flex min-h-svh flex-col items-center justify-center gap-4 px-4 text-center">
      <div aria-hidden className="glow-top pointer-events-none absolute inset-x-0 top-0 -z-10 h-[26rem]" />
      <span className="flex size-16 items-center justify-center rounded-2xl bg-surface-2 text-[#7ff3c9] shadow-[0_0_48px_-12px_rgb(0_201_255/60%)] ring-1 ring-white/10">
        <SearchXIcon className="size-7" aria-hidden />
      </span>
      <h1 className="mt-2 text-2xl font-bold tracking-[-0.02em]">{t("title")}</h1>
      <p className="max-w-sm text-sm text-muted-foreground">{t("text")}</p>
      <Button asChild>
        <Link href="/app">{t("back")}</Link>
      </Button>
    </main>
  );
}
