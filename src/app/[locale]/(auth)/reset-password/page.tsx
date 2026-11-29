import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { TriangleAlertIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { toLocale } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { AuthCard } from "@/components/auth/auth-card";
import { ResetPasswordForm } from "@/components/auth/password-forms";

export async function generateMetadata({ params }: PageProps<"/[locale]/reset-password">): Promise<Metadata> {
  const t = await getTranslations({ locale: toLocale((await params).locale), namespace: "auth.reset" });
  return { title: t("title") };
}

export default async function ResetPasswordPage({ params, searchParams }: PageProps<"/[locale]/reset-password">) {
  setRequestLocale(toLocale((await params).locale));
  const { token, error } = await searchParams;
  const t = await getTranslations("auth.reset");

  if (error || typeof token !== "string" || !token) {
    return (
      <AuthCard title={t("invalidTitle")}>
        <div className="grid gap-4 text-sm">
          <TriangleAlertIcon className="size-8 text-warning" aria-hidden />
          <p className="text-muted-foreground">{t("invalidText")}</p>
          <Button asChild>
            <Link href="/forgot-password">{t("requestNew")}</Link>
          </Button>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t("title")} description={t("subtitle")}>
      <ResetPasswordForm token={token} />
    </AuthCard>
  );
}
