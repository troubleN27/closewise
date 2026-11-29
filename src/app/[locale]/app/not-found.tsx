import { getTranslations } from "next-intl/server";
import { SearchXIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

export default async function WorkspaceNotFound() {
  const t = await getTranslations("app.notFound");
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 px-4 text-center">
      <SearchXIcon className="size-10 text-muted-foreground" aria-hidden />
      <h1 className="text-xl font-semibold">{t("title")}</h1>
      <p className="max-w-sm text-sm text-muted-foreground">{t("text")}</p>
      <Button asChild>
        <Link href="/app">{t("back")}</Link>
      </Button>
    </main>
  );
}
