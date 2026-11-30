import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/brand/logo";

export default async function NotFound() {
  const t = await getTranslations("notFound");
  return (
    <main className="relative isolate flex min-h-svh flex-col items-center justify-center gap-4 px-4 text-center">
      <div aria-hidden className="glow-top pointer-events-none absolute inset-x-0 top-0 -z-10 h-[26rem]" />
      <Logo />
      <p
        aria-hidden
        className="text-[8rem] leading-none font-bold tracking-[-0.06em] text-transparent tabular-nums [-webkit-text-stroke:2px_rgb(146_254_157/55%)] sm:text-[11rem]"
      >
        404
      </p>
      <h1 className="text-2xl font-bold tracking-[-0.02em]">{t("title")}</h1>
      <p className="max-w-sm text-sm text-muted-foreground">{t("text")}</p>
      <Button asChild>
        <Link href="/">{t("home")}</Link>
      </Button>
    </main>
  );
}
