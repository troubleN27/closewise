"use client";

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
import { signUpSchema, type SignUpInput } from "@/lib/validations/auth";

type SignUpFormProps = {
  googleEnabled: boolean;
  /** Where to land after email verification (e.g. back to an invitation). */
  next?: string | null;
  defaultEmail?: string;
};

export function SignUpForm({ googleEnabled, next = null, defaultEmail = "" }: SignUpFormProps) {
  const t = useTranslations("auth");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const errorMessage = useAuthErrorMessage();
  const destination = next ?? `/${locale}/app`;

  const form = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: "", email: defaultEmail, password: "" },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: SignUpInput) {
    const { error } = await authClient.signUp.email({
      ...values,
      locale,
      callbackURL: destination,
    });
    if (error) {
      toast.error(errorMessage(error));
      return;
    }
    router.push(`/${locale}/verify-email?email=${encodeURIComponent(values.email)}`);
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        {googleEnabled ? (
          <>
            <GoogleButton label={t("signUp.google")} callbackURL={destination} />
            <FieldSeparator>{tCommon("orDivider")}</FieldSeparator>
          </>
        ) : null}
        <FormField
          id="name"
          label={t("fields.name")}
          placeholder={t("fields.namePlaceholder")}
          autoComplete="name"
          error={errors.name}
          {...form.register("name")}
        />
        <FormField
          id="email"
          type="email"
          label={t("fields.email")}
          placeholder={t("fields.emailPlaceholder")}
          autoComplete="email"
          error={errors.email}
          {...form.register("email")}
        />
        <FormField
          id="password"
          type="password"
          label={t("fields.password")}
          description={t("fields.passwordHint")}
          autoComplete="new-password"
          error={errors.password}
          {...form.register("password")}
        />
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? <Spinner /> : null}
          {t("signUp.submit")}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          {t.rich("signUp.terms", {
            terms: (chunks) => (
              <Link href="/terms" target="_blank" className="underline underline-offset-2 hover:text-foreground">
                {chunks}
              </Link>
            ),
            privacy: (chunks) => (
              <Link href="/privacy" target="_blank" className="underline underline-offset-2 hover:text-foreground">
                {chunks}
              </Link>
            ),
          })}
        </p>
      </FieldGroup>
    </form>
  );
}
