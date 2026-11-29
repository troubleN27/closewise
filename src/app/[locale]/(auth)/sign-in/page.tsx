import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { toLocale } from "@/i18n/routing";
import { AuthCard } from "@/components/auth/auth-card";
import { SignInForm } from "@/components/auth/sign-in-form";
import { isGoogleEnabled } from "@/lib/auth";
import { safeRedirectPath } from "@/lib/validations/auth";
import { getSession } from "@/server/session";

export async function generateMetadata({ params }: PageProps<"/[locale]/sign-in">): Promise<Metadata> {
  const t = await getTranslations({ locale: toLocale((await params).locale), namespace: "auth.signIn" });
  return { title: t("submit") };
}

export default async function SignInPage({ params, searchParams }: PageProps<"/[locale]/sign-in">) {
  const locale = toLocale((await params).locale);
  setRequestLocale(locale);
  const { next } = await searchParams;
  const nextPath = safeRedirectPath(typeof next === "string" ? next : null);

  if (await getSession()) redirect(nextPath ?? `/${locale}/app`);

  const t = await getTranslations("auth.signIn");
  return (
    <AuthCard
      title={t("title")}
      description={t("subtitle")}
      footer={
        <span>
          {t("noAccount")}{" "}
          <Link href={nextPath ? { pathname: "/sign-up", query: { next: nextPath } } : "/sign-up"} className="font-medium text-primary hover:underline">
            {t("signUpLink")}
          </Link>
        </span>
      }
    >
      <SignInForm googleEnabled={isGoogleEnabled} next={nextPath} />
    </AuthCard>
  );
}
