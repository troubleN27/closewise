"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { MailCheckIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { FormField } from "@/components/auth/form-field";
import { authClient } from "@/lib/auth-client";
import { useAuthErrorMessage } from "@/lib/auth-errors";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  type ForgotPasswordInput,
  type ResetPasswordInput,
} from "@/lib/validations/auth";

export function ForgotPasswordForm() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const errorMessage = useAuthErrorMessage();
  const [sentTo, setSentTo] = useState<string | null>(null);

  const form = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: ForgotPasswordInput) {
    const { error } = await authClient.requestPasswordReset({
      email: values.email,
      redirectTo: `/${locale}/reset-password`,
    });
    if (error) {
      toast.error(errorMessage(error));
      return;
    }
    setSentTo(values.email);
  }

  if (sentTo) {
    return (
      <div className="grid gap-4 text-sm" role="status">
        <MailCheckIcon className="size-8 text-[#7ff3c9] drop-shadow-[0_0_14px_rgb(0_201_255/60%)]" aria-hidden />
        <p className="font-medium">{t("forgot.sentTitle")}</p>
        <p className="text-muted-foreground">{t("forgot.sentText", { email: sentTo })}</p>
      </div>
    );
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        <FormField
          id="email"
          type="email"
          label={t("fields.email")}
          placeholder={t("fields.emailPlaceholder")}
          autoComplete="email"
          error={errors.email}
          {...form.register("email")}
        />
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? <Spinner /> : null}
          {t("forgot.submit")}
        </Button>
      </FieldGroup>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const router = useRouter();
  const errorMessage = useAuthErrorMessage();

  const form = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirm: "" },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: ResetPasswordInput) {
    const { error } = await authClient.resetPassword({ newPassword: values.password, token });
    if (error) {
      toast.error(errorMessage(error));
      return;
    }
    toast.success(t("reset.success"));
    router.push(`/${locale}/sign-in`);
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        <FormField
          id="password"
          type="password"
          label={t("fields.newPassword")}
          description={t("fields.passwordHint")}
          autoComplete="new-password"
          error={errors.password}
          {...form.register("password")}
        />
        <FormField
          id="confirm"
          type="password"
          label={t("fields.confirmPassword")}
          autoComplete="new-password"
          error={errors.confirm}
          {...form.register("confirm")}
        />
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? <Spinner /> : null}
          {t("reset.submit")}
        </Button>
      </FieldGroup>
    </form>
  );
}

export function ResendVerificationButton({ email }: { email: string }) {
  const t = useTranslations("auth.verify");
  const locale = useLocale();
  const errorMessage = useAuthErrorMessage();
  const [pending, setPending] = useState(false);

  async function onClick() {
    setPending(true);
    const { error } = await authClient.sendVerificationEmail({ email, callbackURL: `/${locale}/app` });
    setPending(false);
    if (error) {
      toast.error(errorMessage(error));
      return;
    }
    toast.success(t("resent"));
  }

  return (
    <Button type="button" variant="outline" className="w-full" onClick={onClick} disabled={pending}>
      {pending ? <Spinner /> : null}
      {t("resend")}
    </Button>
  );
}
