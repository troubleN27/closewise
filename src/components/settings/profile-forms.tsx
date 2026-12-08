"use client";

import { GuestLocked } from "@/components/app/guest-locked";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { FormField } from "@/components/auth/form-field";
import { ImageUpload } from "@/components/settings/image-upload";
import { usePathname, useRouter as useLocaleRouter } from "@/i18n/navigation";
import { type Locale } from "@/i18n/routing";
import { LocaleSlider } from "@/components/locale-switcher";
import { authClient } from "@/lib/auth-client";
import { useAuthErrorMessage } from "@/lib/auth-errors";
import { initials } from "@/lib/initials";
import {
  changePasswordSchema,
  profileSchema,
  type ChangePasswordInput,
  type ProfileInput,
} from "@/lib/validations/settings";
import { updateProfile } from "@/server/profile-actions";

type ProfileUser = { name: string; email: string; image: string | null };

export function ProfileForm({ user }: { user: ProfileUser }) {
  const t = useTranslations("app.settings.profile");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const localeRouter = useLocaleRouter();
  const pathname = usePathname();
  const errorMessage = useAuthErrorMessage();

  const form = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user.name, image: user.image, locale },
  });
  const { errors, isSubmitting, isDirty, dirtyFields } = form.formState;

  async function onSubmit(values: ProfileInput) {
    // An unchanged image is not sent again.
    const payload = { ...values, image: dirtyFields.image ? values.image : undefined };
    const result = await updateProfile(payload);
    if (!result.ok) {
      toast.error(errorMessage({ code: result.error }));
      return;
    }
    toast.success(t("saved"));
    form.reset(values);
    if (values.locale !== locale) {
      localeRouter.replace(pathname, { locale: values.locale });
    } else {
      router.refresh();
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <CardContent>
          <FieldGroup>
            <Field>
              <FieldLabel>{t("photo")}</FieldLabel>
              <Controller
                control={form.control}
                name="image"
                render={({ field }) => (
                  <ImageUpload
                    label={t("photo")}
                    rounded="full"
                    value={field.value ?? null}
                    onChange={(value) => field.onChange(value)}
                    disabled={isSubmitting}
                    fallback={
                      <span className="text-lg font-semibold text-muted-foreground" aria-hidden>
                        {initials(user.name)}
                      </span>
                    }
                  />
                )}
              />
            </Field>
            <FormField id="profile-name" label={t("name")} autoComplete="name" error={errors.name} {...form.register("name")} />
            <Field>
              <FieldLabel htmlFor="profile-email">{t("email")}</FieldLabel>
              <Input id="profile-email" value={user.email} readOnly disabled />
            </Field>
            <Field>
              <FieldLabel id="profile-locale-label">{t("language")}</FieldLabel>
              <Controller
                control={form.control}
                name="locale"
                render={({ field }) => (
                  <LocaleSlider
                    size="md"
                    className="w-fit"
                    aria-labelledby="profile-locale-label"
                    value={field.value}
                    onChange={field.onChange}
                    disabled={isSubmitting}
                  />
                )}
              />
            </Field>
          </FieldGroup>
        </CardContent>
        <CardFooter className="mt-6 justify-end">
          <Button type="submit" disabled={isSubmitting || !isDirty}>
            {isSubmitting ? <Spinner /> : null}
            {t("save")}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

/**
 * Password change. An account without a password (e.g. one created with Google sign-in, which
 * was removed) gets a link by email to set one instead — Better Auth creates the password then.
 */
export function PasswordForm({ hasPassword, email, guest = false }: { hasPassword: boolean; email: string; guest?: boolean }) {
  if (guest) return <GuestPasswordCard />;
  if (!hasPassword) return <SetPasswordCard email={email} />;
  return <ChangePasswordCard />;
}

/** Guest access: there is no password to set or change (guest access SPEC §3). */
function GuestPasswordCard() {
  const t = useTranslations("app.settings.profile.password");
  const tGuest = useTranslations("guest");
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardDescription>{tGuest("locked")}</CardDescription>
      </CardHeader>
      <CardFooter>
        <GuestLocked>
          <Button type="button" variant="outline" disabled>
            {t("set")}
          </Button>
        </GuestLocked>
      </CardFooter>
    </Card>
  );
}

function SetPasswordCard({ email }: { email: string }) {
  const t = useTranslations("app.settings.profile.password");
  const locale = useLocale();
  const errorMessage = useAuthErrorMessage();
  const [pending, setPending] = useState(false);

  async function sendLink() {
    setPending(true);
    const { error } = await authClient.requestPasswordReset({ email, redirectTo: `/${locale}/reset-password` });
    setPending(false);
    if (error) {
      toast.error(errorMessage(error));
      return;
    }
    toast.success(t("setSent", { email }));
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardDescription>{t("none")}</CardDescription>
      </CardHeader>
      <CardFooter>
        <Button type="button" variant="outline" onClick={sendLink} disabled={pending}>
          {pending ? <Spinner /> : null}
          {t("set")}
        </Button>
      </CardFooter>
    </Card>
  );
}

function ChangePasswordCard() {
  const t = useTranslations("app.settings.profile.password");
  const errorMessage = useAuthErrorMessage();
  const form = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirm: "" },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: ChangePasswordInput) {
    const { error } = await authClient.changePassword({
      currentPassword: values.currentPassword,
      newPassword: values.newPassword,
      revokeOtherSessions: true,
    });
    if (error) {
      toast.error(errorMessage(error));
      return;
    }
    toast.success(t("changed"));
    form.reset();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <CardContent>
            <FieldGroup>
              <FormField
                id="current-password"
                type="password"
                autoComplete="current-password"
                label={t("current")}
                error={errors.currentPassword}
                {...form.register("currentPassword")}
              />
              <FormField
                id="new-password"
                type="password"
                autoComplete="new-password"
                label={t("new")}
                error={errors.newPassword}
                {...form.register("newPassword")}
              />
              <FormField
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                label={t("confirm")}
                error={errors.confirm}
                {...form.register("confirm")}
              />
            </FieldGroup>
          </CardContent>
          <CardFooter className="mt-6 justify-end">
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? <Spinner /> : null}
              {t("submit")}
            </Button>
          </CardFooter>
      </form>
    </Card>
  );
}

export function DeleteAccountCard({
  hasPassword,
  sharedOwned,
  guest = false,
}: {
  hasPassword: boolean;
  sharedOwned: string[];
  guest?: boolean;
}) {
  const t = useTranslations("app.settings.profile.delete");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const errorMessage = useAuthErrorMessage();
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const blocked = sharedOwned.length > 0;

  async function onDelete(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    // Without a password Better Auth asks for a fresh session instead.
    const { error } = await authClient.deleteUser(hasPassword ? { password } : {});
    if (error) {
      setPending(false);
      toast.error(errorMessage(error));
      return;
    }
    router.replace(`/${locale}`);
    router.refresh();
  }

  return (
    <Card className="ring-destructive/25 [background-image:linear-gradient(160deg,rgb(255_59_48/6%),transparent_45%)]">
      <CardHeader>
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardDescription>{blocked ? t("blocked", { names: sharedOwned.join(", ") }) : t("text")}</CardDescription>
      </CardHeader>
      <CardFooter className="justify-end">
        {guest ? (
          <GuestLocked>
            <Button variant="destructive" disabled>
              {t("button")}
            </Button>
          </GuestLocked>
        ) : (
        <AlertDialog onOpenChange={(open) => !open && setPassword("")}>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" disabled={blocked}>
              {t("button")}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <form onSubmit={onDelete} className="grid gap-4">
              <AlertDialogHeader>
                <AlertDialogTitle>{t("dialogTitle")}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t("text")} {t("dialogText")}
                </AlertDialogDescription>
              </AlertDialogHeader>
              {hasPassword ? (
                <Field>
                  <FieldLabel htmlFor="delete-password">{t("password")}</FieldLabel>
                  <Input
                    id="delete-password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </Field>
              ) : null}
              <AlertDialogFooter>
                <AlertDialogCancel type="button" disabled={pending}>
                  {tCommon("cancel")}
                </AlertDialogCancel>
                <Button type="submit" variant="destructive" disabled={pending || (hasPassword && !password)}>
                  {pending ? <Spinner /> : null}
                  {t("confirm")}
                </Button>
              </AlertDialogFooter>
            </form>
          </AlertDialogContent>
        </AlertDialog>
        )}
      </CardFooter>
    </Card>
  );
}
