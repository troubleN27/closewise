"use client";

import { useState } from "react";
import { Controller, useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { DatePicker } from "@/components/ui/date-picker";
import { FormField } from "@/components/auth/form-field";
import { CompanyPicker, type CompanyOption } from "@/components/crm/company-picker";
import { ContactPicker, type ContactOption } from "@/components/crm/contact-picker";
import { OwnerSelect, type MemberOption } from "@/components/crm/owner-select";
import { TextareaField } from "@/components/crm/textarea-field";
import { useRouter } from "@/i18n/navigation";
import { useActionError } from "@/components/billing/upgrade-dialog";
import { CONTACT_SOURCES } from "@/lib/crm-constants";
import { dealSchema, type DealData } from "@/lib/validations/deals";
import { CURRENCIES } from "@/lib/validations/workspace";
import { createDeal, updateDeal } from "@/server/deal-actions";
import type { PipelineWithStages } from "@/server/pipelines";

type FormValues = {
  title: string;
  amount: string;
  currency: string;
  pipelineId: string;
  stageId: string;
  contactId: string | null;
  companyId: string | null;
  ownerId: string | null;
  expectedCloseDate: string;
  source: string;
  notes: string;
};

export type EditableDeal = {
  id: string;
  title: string;
  amount: string | number;
  currency: string;
  pipelineId: string;
  stageId: string;
  contactId: string | null;
  contactName: string | null;
  companyId: string | null;
  companyName: string | null;
  ownerId: string | null;
  expectedCloseDate: string | null;
  source: string | null;
  notes: string | null;
};

export type DealDefaults = {
  pipelineId?: string;
  stageId?: string;
  contact?: ContactOption | null;
  company?: CompanyOption | null;
};

type Props = {
  slug: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Edit this deal; create a new one when omitted. */
  deal?: EditableDeal;
  pipelines: PipelineWithStages[];
  members: MemberOption[];
  currentUserId: string;
  currency: string;
  defaults?: DealDefaults;
  /** Called with the new deal's id after creation. */
  onCreated?: (id: string) => void;
};

const NONE = "__none__";

function toValues(props: Props): FormValues {
  const { deal, pipelines, currentUserId, currency, defaults } = props;
  if (deal) {
    return {
      title: deal.title,
      amount: Number(deal.amount) ? String(Number(deal.amount)) : "",
      currency: deal.currency,
      pipelineId: deal.pipelineId,
      stageId: deal.stageId,
      contactId: deal.contactId,
      companyId: deal.companyId,
      ownerId: deal.ownerId,
      expectedCloseDate: deal.expectedCloseDate ?? "",
      source: deal.source ?? "",
      notes: deal.notes ?? "",
    };
  }
  const pipeline =
    pipelines.find((p) => p.id === defaults?.pipelineId) ?? pipelines.find((p) => p.isDefault) ?? pipelines[0];
  const stageId = pipeline?.stages.find((s) => s.id === defaults?.stageId)?.id ?? pipeline?.stages[0]?.id ?? "";
  return {
    title: "",
    amount: "",
    currency,
    pipelineId: pipeline?.id ?? "",
    stageId,
    contactId: defaults?.contact?.id ?? null,
    companyId: defaults?.company?.id ?? defaults?.contact?.companyId ?? null,
    ownerId: currentUserId,
    expectedCloseDate: "",
    source: "",
    notes: "",
  };
}

/** Create / edit a deal in a side panel (SPEC §6.1). */
export function DealSheet(props: Props) {
  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-lg">
        <DealForm {...props} />
      </SheetContent>
    </Sheet>
  );
}

function DealForm(props: Props) {
  const { slug, onOpenChange, deal, pipelines, members, currentUserId, defaults, onCreated } = props;
  const t = useTranslations("app.deals");
  const tFields = useTranslations("app.deals.fields");
  const tSources = useTranslations("app.contacts.sources");
  const tPicker = useTranslations("app.picker");
  const tValidation = useTranslations("validation");
  const tCommon = useTranslations("common");
  const showError = useActionError();
  const router = useRouter();

  const [contact, setContact] = useState<ContactOption | { id: string; name: string } | null>(
    deal?.contactId && deal.contactName
      ? { id: deal.contactId, name: deal.contactName }
      : (defaults?.contact ?? null),
  );
  const [company, setCompany] = useState<CompanyOption | null>(
    deal?.companyId && deal.companyName
      ? { id: deal.companyId, name: deal.companyName }
      : defaults?.company
        ? defaults.company
        : defaults?.contact?.companyId && defaults.contact.companyName
          ? { id: defaults.contact.companyId, name: defaults.contact.companyName }
          : null,
  );

  const form = useForm<FormValues, unknown, DealData>({
    resolver: zodResolver(dealSchema) as unknown as Resolver<FormValues, unknown, DealData>,
    defaultValues: toValues(props),
  });
  const { errors, isSubmitting } = form.formState;
  const pipelineId = useWatch({ control: form.control, name: "pipelineId" });
  const pipeline = pipelines.find((p) => p.id === pipelineId);

  async function save(data: DealData) {
    const result = deal ? await updateDeal(slug, deal.id, data) : await createDeal(slug, data);
    if (!result.ok) {
      showError(result);
      return;
    }
    toast.success(deal ? t("saved") : t("created"));
    onOpenChange(false);
    if (!deal) onCreated?.(result.data.id);
    router.refresh();
  }

  return (
    <>
      <SheetHeader className="border-b">
        <SheetTitle>{deal ? t("editTitle") : t("createTitle")}</SheetTitle>
        <SheetDescription>{t("sheetDescription")}</SheetDescription>
      </SheetHeader>
      <form onSubmit={form.handleSubmit(save)} noValidate className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 overflow-y-auto p-4">
          <fieldset disabled={isSubmitting} className="contents">
            <FieldGroup>
              <FormField id="deal-title" label={tFields("title")} autoComplete="off" error={errors.title} {...form.register("title")} />
              <div className="grid grid-cols-[1fr_7rem] gap-4">
                <FormField
                  id="deal-amount"
                  label={tFields("amount")}
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0"
                  error={errors.amount}
                  {...form.register("amount")}
                />
                <Field>
                  <FieldLabel htmlFor="deal-currency">{tFields("currency")}</FieldLabel>
                  <Controller
                    control={form.control}
                    name="currency"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger id="deal-currency" className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CURRENCIES.map((code) => (
                            <SelectItem key={code} value={code}>
                              {code}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="deal-pipeline">{tFields("pipeline")}</FieldLabel>
                  <Controller
                    control={form.control}
                    name="pipelineId"
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={(value) => {
                          field.onChange(value);
                          const next = pipelines.find((p) => p.id === value);
                          form.setValue("stageId", next?.stages[0]?.id ?? "", { shouldDirty: true });
                        }}
                      >
                        <SelectTrigger id="deal-pipeline" className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {pipelines.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </Field>
                <Field data-invalid={Boolean(errors.stageId) || undefined}>
                  <FieldLabel htmlFor="deal-stage">{tFields("stage")}</FieldLabel>
                  <Controller
                    control={form.control}
                    name="stageId"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger id="deal-stage" className="w-full" aria-invalid={Boolean(errors.stageId) || undefined}>
                          <SelectValue placeholder={t("stagePlaceholder")} />
                        </SelectTrigger>
                        <SelectContent>
                          {pipeline?.stages.map((stage) => (
                            <SelectItem key={stage.id} value={stage.id}>
                              {stage.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {errors.stageId?.message ? <FieldError>{tValidation(errors.stageId.message as never)}</FieldError> : null}
                </Field>
              </div>
              <Field>
                <FieldLabel htmlFor="deal-contact">{tFields("contact")}</FieldLabel>
                <ContactPicker
                  slug={slug}
                  id="deal-contact"
                  value={contact}
                  emptyLabel={tPicker("noContact")}
                  onChange={(option) => {
                    setContact(option);
                    form.setValue("contactId", option?.id ?? null, { shouldDirty: true });
                    if (option?.companyId && option.companyName && !form.getValues("companyId")) {
                      setCompany({ id: option.companyId, name: option.companyName });
                      form.setValue("companyId", option.companyId, { shouldDirty: true });
                    }
                  }}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="deal-company">{tFields("company")}</FieldLabel>
                <CompanyPicker
                  slug={slug}
                  id="deal-company"
                  value={company}
                  emptyLabel={tPicker("noCompany")}
                  onChange={(option) => {
                    setCompany(option);
                    form.setValue("companyId", option?.id ?? null, { shouldDirty: true });
                  }}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="deal-owner">{tFields("owner")}</FieldLabel>
                  <Controller
                    control={form.control}
                    name="ownerId"
                    render={({ field }) => (
                      <OwnerSelect
                        id="deal-owner"
                        members={members}
                        currentUserId={currentUserId}
                        value={field.value}
                        onChange={field.onChange}
                        emptyLabel={tPicker("noOwner")}
                      />
                    )}
                  />
                </Field>
                <Field data-invalid={Boolean(errors.expectedCloseDate) || undefined}>
                  <FieldLabel htmlFor="deal-close-date">{tFields("expectedCloseDate")}</FieldLabel>
                  <Controller
                    control={form.control}
                    name="expectedCloseDate"
                    render={({ field }) => (
                      <DatePicker
                        id="deal-close-date"
                        value={field.value ?? ""}
                        onChange={field.onChange}
                        aria-invalid={Boolean(errors.expectedCloseDate) || undefined}
                      />
                    )}
                  />
                  {errors.expectedCloseDate?.message ? (
                    <FieldError>{tValidation(errors.expectedCloseDate.message as never)}</FieldError>
                  ) : null}
                </Field>
              </div>
              <Field>
                <FieldLabel htmlFor="deal-source">{tFields("source")}</FieldLabel>
                <Controller
                  control={form.control}
                  name="source"
                  render={({ field }) => (
                    <Select value={field.value || NONE} onValueChange={(value) => field.onChange(value === NONE ? "" : value)}>
                      <SelectTrigger id="deal-source" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>{tPicker("notSet")}</SelectItem>
                        {CONTACT_SOURCES.map((source) => (
                          <SelectItem key={source} value={source}>
                            {tSources(source)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
              <TextareaField id="deal-notes" label={tFields("notes")} error={errors.notes} {...form.register("notes")} />
            </FieldGroup>
          </fieldset>
        </div>
        <SheetFooter className="border-t sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            {tCommon("cancel")}
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? <Spinner /> : null}
            {tCommon("save")}
          </Button>
        </SheetFooter>
      </form>
    </>
  );
}
