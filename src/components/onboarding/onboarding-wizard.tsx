"use client";

import { useState } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { PlusIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { FormField } from "@/components/auth/form-field";
import { authClient } from "@/lib/auth-client";
import { useAuthErrorMessage } from "@/lib/auth-errors";
import { slugify } from "@/lib/slug";
import {
  CURRENCIES,
  INVITE_ROLES,
  createWorkspaceSchema,
  inviteSchema,
  type CreateWorkspaceInput,
  type InviteInput,
} from "@/lib/validations/workspace";
import { createWorkspace } from "@/server/workspace-actions";

type CreatedWorkspace = { id: string; slug: string; name: string };

const TOTAL_STEPS = 2;

export function OnboardingWizard({ appUrl }: { appUrl: string }) {
  const t = useTranslations("onboarding");
  const [workspace, setWorkspace] = useState<CreatedWorkspace | null>(null);

  return (
    <div className="mt-8 grid gap-3">
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {t("stepOf", { current: workspace ? 2 : 1, total: TOTAL_STEPS })}
      </p>
      {workspace ? (
        <InviteStep workspace={workspace} />
      ) : (
        <WorkspaceStep appUrl={appUrl} onCreated={setWorkspace} />
      )}
    </div>
  );
}

function WorkspaceStep({ appUrl, onCreated }: { appUrl: string; onCreated: (w: CreatedWorkspace) => void }) {
  const t = useTranslations("onboarding");
  const tErrors = useTranslations("errors");
  const tValidation = useTranslations("validation");
  const locale = useLocale();

  const form = useForm<CreateWorkspaceInput>({
    resolver: zodResolver(createWorkspaceSchema),
    defaultValues: { name: "", currency: locale === "ru" ? "RUB" : "USD", withSamples: true },
  });
  const { errors, isSubmitting } = form.formState;
  const name = useWatch({ control: form.control, name: "name" });
  const host = appUrl.replace(/^https?:\/\//, "");
  const previewUrl = `${host}/${locale}/app/${slugify(name || "workspace")}`;

  async function onSubmit(values: CreateWorkspaceInput) {
    const result = await createWorkspace(values);
    if (!result.ok) {
      const key = result.error as Parameters<typeof tErrors>[0];
      toast.error(tErrors.has(key) ? tErrors(key) : tErrors("generic"));
      return;
    }
    toast.success(t("created", { name: result.name }));
    if (result.samplesFailed) toast.warning(t("start.failed"));
    onCreated(result);
  }

  return (
    <Card>
      <CardContent className="pt-6">
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <FieldGroup>
            <FormField
              id="workspace-name"
              label={t("workspace.name")}
              placeholder={t("workspace.namePlaceholder")}
              description={t("workspace.address", { url: previewUrl })}
              autoFocus
              error={errors.name}
              {...form.register("name")}
            />
            <Field data-invalid={Boolean(errors.currency) || undefined}>
              <FieldLabel htmlFor="workspace-currency">{t("workspace.currency")}</FieldLabel>
              <Controller
                control={form.control}
                name="currency"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="workspace-currency" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CURRENCIES.map((currency) => (
                        <SelectItem key={currency} value={currency}>
                          {t(`currencies.${currency}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FieldDescription>{t("workspace.currencyHint")}</FieldDescription>
              {errors.currency ? <FieldError>{tValidation("currencyRequired")}</FieldError> : null}
            </Field>
            <Controller
              control={form.control}
              name="withSamples"
              render={({ field }) => (
                <FieldSet>
                  <FieldLegend variant="label">{t("start.legend")}</FieldLegend>
                  <RadioGroup
                    value={field.value ? "samples" : "empty"}
                    onValueChange={(value) => field.onChange(value === "samples")}
                    className="sm:grid-cols-2"
                  >
                    {(["samples", "empty"] as const).map((option) => (
                      <FieldLabel key={option} htmlFor={`workspace-start-${option}`}>
                        <Field orientation="horizontal">
                          <FieldContent>
                            <FieldTitle id={`workspace-start-${option}-title`}>{t(`start.${option}.title`)}</FieldTitle>
                            <FieldDescription id={`workspace-start-${option}-text`}>
                              {t(`start.${option}.text`)}
                            </FieldDescription>
                          </FieldContent>
                          <RadioGroupItem
                            value={option}
                            id={`workspace-start-${option}`}
                            aria-labelledby={`workspace-start-${option}-title`}
                            aria-describedby={`workspace-start-${option}-text`}
                          />
                        </Field>
                      </FieldLabel>
                    ))}
                  </RadioGroup>
                </FieldSet>
              )}
            />
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? <Spinner /> : null}
              {t("workspace.submit")}
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}

function InviteStep({ workspace }: { workspace: CreatedWorkspace }) {
  const t = useTranslations("onboarding");
  const tValidation = useTranslations("validation");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const errorMessage = useAuthErrorMessage();
  const [skipping, setSkipping] = useState(false);
  const appHome = `/${locale}/app/${workspace.slug}/dashboard`;

  const form = useForm<InviteInput>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { invites: [{ email: "", role: "member" }] },
  });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "invites" });
  const { errors, isSubmitting } = form.formState;

  function goToApp() {
    router.push(appHome);
    router.refresh();
  }

  async function onSubmit(values: InviteInput) {
    const invites = values.invites.filter((invite) => invite.email);
    if (invites.length === 0) {
      goToApp();
      return;
    }
    let sent = 0;
    for (const invite of invites) {
      const { error } = await authClient.organization.inviteMember({
        email: invite.email,
        role: invite.role,
        organizationId: workspace.id,
      });
      if (error) {
        toast.error(t("invite.failed", { email: invite.email, reason: errorMessage(error) }));
      } else {
        sent += 1;
      }
    }
    if (sent > 0) toast.success(t("invite.sent", { count: sent }));
    if (sent === invites.length) goToApp();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("invite.title")}</h2>
        </CardTitle>
        <CardDescription>{t("invite.subtitle")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <FieldGroup>
            {fields.map((item, index) => {
              const emailError = errors.invites?.[index]?.email;
              return (
                <div key={item.id} className="grid grid-cols-[1fr_auto] items-start gap-2 sm:grid-cols-[1fr_10rem_auto]">
                  <Field data-invalid={Boolean(emailError) || undefined} className="col-span-2 sm:col-span-1">
                    <FieldLabel htmlFor={`invite-email-${index}`} className={index > 0 ? "sr-only" : undefined}>
                      {t("invite.email")}
                    </FieldLabel>
                    <Input
                      id={`invite-email-${index}`}
                      type="email"
                      autoComplete="off"
                      placeholder="colleague@company.com"
                      aria-invalid={Boolean(emailError) || undefined}
                      {...form.register(`invites.${index}.email`)}
                    />
                    {emailError ? <FieldError>{tValidation("emailInvalid")}</FieldError> : null}
                  </Field>
                  <Field>
                    <FieldLabel htmlFor={`invite-role-${index}`} className={index > 0 ? "sr-only" : undefined}>
                      {t("invite.role")}
                    </FieldLabel>
                    <Controller
                      control={form.control}
                      name={`invites.${index}.role`}
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger id={`invite-role-${index}`} className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {INVITE_ROLES.map((role) => (
                              <SelectItem key={role} value={role}>
                                {t(`invite.roles.${role}`)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </Field>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={index === 0 ? "sm:mt-[1.625rem]" : undefined}
                    aria-label={t("invite.remove")}
                    disabled={fields.length === 1}
                    onClick={() => remove(index)}
                  >
                    <XIcon />
                  </Button>
                </div>
              );
            })}
            {fields.length < 10 ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="justify-self-start"
                onClick={() => append({ email: "", role: "member" })}
              >
                <PlusIcon />
                {t("invite.add")}
              </Button>
            ) : null}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="ghost"
                disabled={isSubmitting || skipping}
                onClick={() => {
                  setSkipping(true);
                  goToApp();
                }}
              >
                {skipping ? <Spinner /> : null}
                {tCommon("skip")}
              </Button>
              <Button type="submit" disabled={isSubmitting || skipping}>
                {isSubmitting ? <Spinner /> : null}
                {t("invite.submit")}
              </Button>
            </div>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
