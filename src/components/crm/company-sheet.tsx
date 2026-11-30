"use client";

import { Controller, useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { FormField } from "@/components/auth/form-field";
import { OwnerSelect, type MemberOption } from "@/components/crm/owner-select";
import { TextareaField } from "@/components/crm/textarea-field";
import { useRouter } from "@/i18n/navigation";
import { useAuthErrorMessage } from "@/lib/auth-errors";
import { COMPANY_SIZES } from "@/lib/crm-constants";
import { companySchema, type CompanyData } from "@/lib/validations/crm";
import { createCompany, updateCompany } from "@/server/company-actions";

type CompanyFormValues = {
  name: string;
  website: string;
  industry: string;
  size: string;
  address: string;
  ownerId: string | null;
  notes: string;
};

export type EditableCompany = {
  id: string;
  name: string;
  website: string | null;
  industry: string | null;
  size: string | null;
  address: string | null;
  ownerId: string | null;
  notes: string | null;
};

type Props = {
  slug: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  company?: EditableCompany;
  members: MemberOption[];
  currentUserId: string;
};

const NONE = "__none__";

export function CompanySheet(props: Props) {
  return (
    // The content (and the form) unmounts when closed, so each opening starts from the current record.
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-lg">
        <CompanyForm {...props} />
      </SheetContent>
    </Sheet>
  );
}

function CompanyForm({ slug, onOpenChange, company, members, currentUserId }: Props) {
  const t = useTranslations("app.companies");
  const tFields = useTranslations("app.companies.fields");
  const tSizes = useTranslations("app.companies.sizes");
  const tPicker = useTranslations("app.picker");
  const tCommon = useTranslations("common");
  const errorMessage = useAuthErrorMessage();
  const router = useRouter();

  const form = useForm<CompanyFormValues, unknown, CompanyData>({
    resolver: zodResolver(companySchema) as unknown as Resolver<CompanyFormValues, unknown, CompanyData>,
    defaultValues: {
      name: company?.name ?? "",
      website: company?.website ?? "",
      industry: company?.industry ?? "",
      size: company?.size ?? "",
      address: company?.address ?? "",
      ownerId: company ? company.ownerId : currentUserId,
      notes: company?.notes ?? "",
    },
  });
  const { errors, isSubmitting } = form.formState;

  async function save(data: CompanyData) {
    const result = company ? await updateCompany(slug, company.id, data) : await createCompany(slug, data);
    if (!result.ok) {
      toast.error(errorMessage({ code: result.error }));
      return;
    }
    toast.success(company ? t("saved") : t("created"));
    onOpenChange(false);
    router.refresh();
  }

  return (
    <>
      <SheetHeader className="border-b">
        <SheetTitle>{company ? t("editTitle") : t("createTitle")}</SheetTitle>
        <SheetDescription>{t("sheetDescription")}</SheetDescription>
      </SheetHeader>
      <form onSubmit={form.handleSubmit(save)} noValidate className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 overflow-y-auto p-4">
          <fieldset disabled={isSubmitting} className="contents">
            <FieldGroup>
              <FormField id="company-name" label={tFields("name")} autoComplete="off" error={errors.name} {...form.register("name")} />
              <FormField
                id="company-website"
                label={tFields("website")}
                inputMode="url"
                placeholder="example.com"
                error={errors.website}
                {...form.register("website")}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField id="company-industry" label={tFields("industry")} error={errors.industry} {...form.register("industry")} />
                <Field>
                  <FieldLabel htmlFor="company-size">{tFields("size")}</FieldLabel>
                  <Controller
                    control={form.control}
                    name="size"
                    render={({ field }) => (
                      <Select value={field.value || NONE} onValueChange={(value) => field.onChange(value === NONE ? "" : value)}>
                        <SelectTrigger id="company-size" className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NONE}>{tPicker("notSet")}</SelectItem>
                          {COMPANY_SIZES.map((size) => (
                            <SelectItem key={size} value={size}>
                              {tSizes(size)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </Field>
              </div>
              <FormField id="company-address" label={tFields("address")} error={errors.address} {...form.register("address")} />
              <Field>
                <FieldLabel htmlFor="company-owner">{tFields("owner")}</FieldLabel>
                <Controller
                  control={form.control}
                  name="ownerId"
                  render={({ field }) => (
                    <OwnerSelect
                      id="company-owner"
                      members={members}
                      currentUserId={currentUserId}
                      value={field.value}
                      onChange={field.onChange}
                      emptyLabel={tPicker("noOwner")}
                    />
                  )}
                />
              </Field>
              <TextareaField id="company-notes" label={tFields("notes")} error={errors.notes} {...form.register("notes")} />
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
