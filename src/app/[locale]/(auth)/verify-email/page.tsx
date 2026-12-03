import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { MailIcon, TriangleAlertIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { toLocale } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { AuthCard } from "@/components/auth/auth-card";
import { ResendVerificationButton } from "@/components/auth/password-forms";

export async function generateMetadata({ params }: PageProps<"/[locale]/verify-email">): Promise<Metadata> {
  const t = await getTranslations({ locale: toLocale((await params).locale), namespace: "auth.verify" });
  return { title: t("title") };
}

export default async function VerifyEmailPage({ params, searchParams }: PageProps<"/[locale]/verify-email">) {
  setRequestLocale(toLocale((await params).locale));
  const { email, error } = await searchParams;
  const t = await getTranslations("auth.verify");

  // Better Auth redirects here with ?error=… when the verification link is invalid or expired.
  if (error) {
    return (
      <AuthCard title={t("invalidTitle")}>
        <div className="grid gap-4 text-sm">
          <TriangleAlertIcon className="size-8 text-warning" aria-hidden />
          <p className="text-muted-foreground">{t("invalidText")}</p>
          <Button asChild>
            <Link href="/sign-in">{t("toSignIn")}</Link>
          </Button>
        </div>
      </AuthCard>
    );
  }

  const address = typeof email === "string" ? email : null;
  return (
    <AuthCard
      title={t("title")}
      icon={
        <span aria-hidden className="tone-fill-blue grid size-11 shrink-0 place-items-center rounded-xl text-black">
          <MailIcon className="size-5" strokeWidth={2.4} />
        </span>
      }
    >
      <div className="grid gap-4 text-sm" role="status">
        <p>{address ? t("text", { email: address }) : t("textNoEmail")}</p>
        <p className="text-muted-foreground">{t("spam")}</p>
        {address ? <ResendVerificationButton email={address} /> : null}
        <Button asChild variant="ghost">
          <Link href="/sign-in">{t("toSignIn")}</Link>
        </Button>
      </div>
    </AuthCard>
  );
}
