import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { toLocale } from "@/i18n/routing";
import { AuthCard } from "@/components/auth/auth-card";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { isGoogleEnabled } from "@/lib/auth";
import { safeRedirectPath } from "@/lib/validations/auth";
import { getSession } from "@/server/session";

export async function generateMetadata({ params }: PageProps<"/[locale]/sign-up">): Promise<Metadata> {
  const t = await getTranslations({ locale: toLocale((await params).locale), namespace: "auth.signUp" });
  return { title: t("submit") };
}

export default async function SignUpPage({ params, searchParams }: PageProps<"/[locale]/sign-up">) {
  const locale = toLocale((await params).locale);
  setRequestLocale(locale);
  const { next, email } = await searchParams;
  const nextPath = safeRedirectPath(typeof next === "string" ? next : null);
  if (await getSession()) redirect(nextPath ?? `/${locale}/app`);

  const t = await getTranslations("auth.signUp");
  return (
    <AuthCard
      title={t("title")}
      description={t("subtitle")}
      footer={
        <span>
          {t("hasAccount")}{" "}
          <Link href={nextPath ? { pathname: "/sign-in", query: { next: nextPath } } : "/sign-in"} className="font-medium text-primary hover:underline">
            {t("signInLink")}
          </Link>
        </span>
      }
    >
      <SignUpForm
        googleEnabled={isGoogleEnabled}
        next={nextPath}
        defaultEmail={typeof email === "string" ? email.slice(0, 254) : ""}
      />
    </AuthCard>
  );
}
