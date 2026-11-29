"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { FieldGroup, FieldSeparator } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { FormField } from "@/components/auth/form-field";
import { GoogleButton } from "@/components/auth/google-button";
import { authClient } from "@/lib/auth-client";
import { useAuthErrorMessage } from "@/lib/auth-errors";
import { signInSchema, type SignInInput } from "@/lib/validations/auth";

export function SignInForm({ googleEnabled, next }: { googleEnabled: boolean; next: string | null }) {
  const t = useTranslations("auth");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const errorMessage = useAuthErrorMessage();
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const destination = next ?? `/${locale}/app`;

  const form = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: SignInInput) {
    setUnverifiedEmail(null);
    const { error } = await authClient.signIn.email(values);
    if (error) {
      if (error.code === "EMAIL_NOT_VERIFIED") {
        setUnverifiedEmail(values.email);
        return;
      }
      toast.error(errorMessage(error));
      return;
    }
    router.push(destination);
    router.refresh();
  }

  async function resend() {
    if (!unverifiedEmail) return;
    setResending(true);
    const { error } = await authClient.sendVerificationEmail({
      email: unverifiedEmail,
      callbackURL: `/${locale}/app`,
    });
    setResending(false);
    if (error) {
      toast.error(errorMessage(error));
      return;
    }
    router.push(`/${locale}/verify-email?email=${encodeURIComponent(unverifiedEmail)}`);
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        {googleEnabled ? (
          <>
            <GoogleButton label={t("signIn.google")} callbackURL={destination} />
            <FieldSeparator>{tCommon("orDivider")}</FieldSeparator>
          </>
        ) : null}
        {unverifiedEmail ? (
          <div role="alert" className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
            <p>{t("signIn.notVerified")}</p>
            <Button type="button" variant="link" className="h-auto px-0" onClick={resend} disabled={resending}>
              {resending ? <Spinner /> : null}
              {t("signIn.resend")}
            </Button>
          </div>
        ) : null}
        <FormField
          id="email"
          type="email"
          label={t("fields.email")}
          placeholder={t("fields.emailPlaceholder")}
          autoComplete="email"
          error={errors.email}
          {...form.register("email")}
        />
        <div className="grid gap-2">
          <FormField
            id="password"
            type="password"
            label={t("fields.password")}
            autoComplete="current-password"
            error={errors.password}
            {...form.register("password")}
          />
          <Link href="/forgot-password" className="justify-self-end text-sm text-primary hover:underline">
            {t("signIn.forgot")}
          </Link>
        </div>
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? <Spinner /> : null}
          {t("signIn.submit")}
        </Button>
      </FieldGroup>
    </form>
  );
}
