"use client";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { FormField } from "@/components/auth/form-field";
import { ImageUpload } from "@/components/settings/image-upload";
import { useAuthErrorMessage } from "@/lib/auth-errors";
import { workspaceSettingsSchema, type WorkspaceSettingsInput } from "@/lib/validations/settings";
import { CURRENCIES } from "@/lib/validations/workspace";
import { updateWorkspace } from "@/server/settings-actions";

type Props = {
  slug: string;
  canEdit: boolean;
  address: string;
  defaults: { name: string; currency: WorkspaceSettingsInput["currency"]; logo: string | null };
};

export function WorkspaceSettingsForm({ slug, canEdit, address, defaults }: Props) {
  const t = useTranslations("app.settings.workspace");
  const tCurrency = useTranslations("onboarding.currencies");
  const router = useRouter();
  const errorMessage = useAuthErrorMessage();

  const form = useForm<WorkspaceSettingsInput>({
    resolver: zodResolver(workspaceSettingsSchema),
    defaultValues: defaults,
  });
  const { errors, isSubmitting, isDirty } = form.formState;

  async function onSubmit(values: WorkspaceSettingsInput) {
    const result = await updateWorkspace(slug, values);
    if (!result.ok) {
      toast.error(errorMessage({ code: result.error }));
      return;
    }
    toast.success(t("saved"));
    form.reset(values);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardDescription>{canEdit ? t("description") : t("readOnly")}</CardDescription>
      </CardHeader>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <CardContent>
          <fieldset disabled={!canEdit || isSubmitting} className="contents">
            <FieldGroup>
              <Field>
                <FieldLabel>{t("logo")}</FieldLabel>
                <Controller
                  control={form.control}
                  name="logo"
                  render={({ field }) => (
                    <ImageUpload
                      label={t("logo")}
                      value={field.value ?? null}
                      onChange={(value) => field.onChange(value)}
                      disabled={!canEdit}
                      fallback={
                        <span className="text-xl font-semibold text-muted-foreground" aria-hidden>
                          {defaults.name.charAt(0).toUpperCase()}
                        </span>
                      }
                    />
                  )}
                />
              </Field>
              <FormField id="workspace-name" label={t("name")} error={errors.name} {...form.register("name")} />
              <Field>
                <FieldLabel htmlFor="workspace-address">{t("address")}</FieldLabel>
                <Input id="workspace-address" value={address} readOnly disabled />
                <FieldDescription>{t("addressHint")}</FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="workspace-currency">{t("currency")}</FieldLabel>
                <Controller
                  control={form.control}
                  name="currency"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange} disabled={!canEdit}>
                      <SelectTrigger id="workspace-currency" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CURRENCIES.map((currency) => (
                          <SelectItem key={currency} value={currency}>
                            {tCurrency(currency)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
            </FieldGroup>
          </fieldset>
        </CardContent>
        {canEdit ? (
          <CardFooter className="mt-6 justify-end">
            <Button type="submit" disabled={isSubmitting || !isDirty}>
              {isSubmitting ? <Spinner /> : null}
              {t("save")}
            </Button>
          </CardFooter>
        ) : null}
      </form>
    </Card>
  );
}
