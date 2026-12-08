import type { Metadata } from "next";
import { GuestStartButton, GuestStartCaption } from "@/components/guest/guest-start-button";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { toLocale } from "@/i18n/routing";
import { AuthCard } from "@/components/auth/auth-card";
import { SignInForm } from "@/components/auth/sign-in-form";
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
          <Link href={nextPath ? { pathname: "/sign-up", query: { next: nextPath } } : "/sign-up"} className="font-medium text-tone-yellow decoration-tone-yellow/40 underline-offset-4 hover:underline">
            {t("signUpLink")}
          </Link>
        </span>
      }
    >
      <SignInForm next={nextPath} />
      <div className="mt-6 grid gap-2 border-t border-white/[0.07] pt-6 text-center">
        <GuestStartButton size="default" className="w-full" />
        <GuestStartCaption className="text-xs" />
      </div>
    </AuthCard>
  );
}
