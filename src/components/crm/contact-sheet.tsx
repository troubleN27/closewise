"use client";

import { useState } from "react";
import { Controller, useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { FormField } from "@/components/auth/form-field";
import { CompanyPicker, type CompanyOption } from "@/components/crm/company-picker";
import { OwnerSelect, type MemberOption } from "@/components/crm/owner-select";
import { TextareaField } from "@/components/crm/textarea-field";
import { Link, useRouter } from "@/i18n/navigation";
import { useAuthErrorMessage } from "@/lib/auth-errors";
import { CONTACT_SOURCES } from "@/lib/crm-constants";
import { contactSchema, type ContactData } from "@/lib/validations/crm";
import { createContact, updateContact, type SaveContactResult } from "@/server/contact-actions";

export type ContactFormValues = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  position: string;
  companyId: string | null;
  source: string;
  tags: string;
  ownerId: string | null;
  notes: string;
};

export type EditableContact = {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  position: string | null;
  companyId: string | null;
  companyName: string | null;
  source: string | null;
  tags: string[];
  ownerId: string | null;
  notes: string | null;
};

type Props = {
  slug: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Edit this contact; create a new one when omitted. */
  contact?: EditableContact;
  members: MemberOption[];
  currentUserId: string;
  /** Prefilled company when creating from a company card. */
  defaultCompany?: CompanyOption | null;
};

const NONE = "__none__";

function toValues(contact: EditableContact | undefined, currentUserId: string, company?: CompanyOption | null): ContactFormValues {
  return {
    firstName: contact?.firstName ?? "",
    lastName: contact?.lastName ?? "",
    email: contact?.email ?? "",
    phone: contact?.phone ?? "",
    position: contact?.position ?? "",
    companyId: contact ? contact.companyId : (company?.id ?? null),
    source: contact?.source ?? "",
    tags: contact?.tags.join(", ") ?? "",
    ownerId: contact ? contact.ownerId : currentUserId,
    notes: contact?.notes ?? "",
  };
}

/** Create / edit a contact in a side panel (SPEC §6.1); warns about duplicates (§6.2). */
export function ContactSheet(props: Props) {
  return (
    // The content (and the form) unmounts when closed, so each opening starts from the current record.
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-lg">
        <ContactForm {...props} />
      </SheetContent>
    </Sheet>
  );
}

function ContactForm({ slug, onOpenChange, contact, members, currentUserId, defaultCompany }: Props) {
  const t = useTranslations("app.contacts");
  const tFields = useTranslations("app.contacts.fields");
  const tSources = useTranslations("app.contacts.sources");
  const tPicker = useTranslations("app.picker");
  const tCommon = useTranslations("common");
  const errorMessage = useAuthErrorMessage();
  const router = useRouter();

  const [company, setCompany] = useState<CompanyOption | null>(
    contact?.companyId && contact.companyName ? { id: contact.companyId, name: contact.companyName } : (defaultCompany ?? null),
  );
  const [duplicate, setDuplicate] = useState<Extract<SaveContactResult, { status: "duplicate" }>["duplicate"] | null>(null);
  const [pendingData, setPendingData] = useState<ContactData | null>(null);
  const [forcing, setForcing] = useState(false);

  const form = useForm<ContactFormValues, unknown, ContactData>({
    resolver: zodResolver(contactSchema) as unknown as Resolver<ContactFormValues, unknown, ContactData>,
    defaultValues: toValues(contact, currentUserId, defaultCompany),
  });
  const { errors, isSubmitting } = form.formState;

  async function save(data: ContactData, force: boolean) {
    const result = contact
      ? await updateContact(slug, contact.id, data, { force })
      : await createContact(slug, data, { force });
    if (!result.ok) {
      toast.error(errorMessage({ code: result.error }));
      return;
    }
    if (result.data.status === "duplicate") {
      setPendingData(data);
      setDuplicate(result.data.duplicate);
      return;
    }
    toast.success(contact ? t("saved") : t("created"));
    onOpenChange(false);
    router.refresh();
  }

  async function saveAnyway() {
    if (!pendingData) return;
    setForcing(true);
    await save(pendingData, true);
    setForcing(false);
    setDuplicate(null);
  }

  return (
    <>
      <SheetHeader className="border-b">
        <SheetTitle>{contact ? t("editTitle") : t("createTitle")}</SheetTitle>
        <SheetDescription>{t("sheetDescription")}</SheetDescription>
      </SheetHeader>
      <form onSubmit={form.handleSubmit((data) => save(data, false))} noValidate className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 overflow-y-auto p-4">
          <fieldset disabled={isSubmitting} className="contents">
            <FieldGroup>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField id="contact-first-name" label={tFields("firstName")} autoComplete="off" error={errors.firstName} {...form.register("firstName")} />
                <FormField id="contact-last-name" label={tFields("lastName")} autoComplete="off" error={errors.lastName} {...form.register("lastName")} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField id="contact-email" type="email" label={tFields("email")} autoComplete="off" error={errors.email} {...form.register("email")} />
                <FormField id="contact-phone" type="tel" label={tFields("phone")} autoComplete="off" error={errors.phone} {...form.register("phone")} />
              </div>
              <FormField id="contact-position" label={tFields("position")} error={errors.position} {...form.register("position")} />
              <Field>
                <FieldLabel htmlFor="contact-company">{tFields("company")}</FieldLabel>
                <CompanyPicker
                  slug={slug}
                  id="contact-company"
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
                  <FieldLabel htmlFor="contact-source">{tFields("source")}</FieldLabel>
                  <Controller
                    control={form.control}
                    name="source"
                    render={({ field }) => (
                      <Select value={field.value || NONE} onValueChange={(value) => field.onChange(value === NONE ? "" : value)}>
                        <SelectTrigger id="contact-source" className="w-full">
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
                <Field>
                  <FieldLabel htmlFor="contact-owner">{tFields("owner")}</FieldLabel>
                  <Controller
                    control={form.control}
                    name="ownerId"
                    render={({ field }) => (
                      <OwnerSelect
                        id="contact-owner"
                        members={members}
                        currentUserId={currentUserId}
                        value={field.value}
                        onChange={field.onChange}
                        emptyLabel={tPicker("noOwner")}
                      />
                    )}
                  />
                </Field>
              </div>
              <FormField
                id="contact-tags"
                label={tFields("tags")}
                description={t("tagsHint")}
                error={errors.tags as never}
                {...form.register("tags")}
              />
              <TextareaField id="contact-notes" label={tFields("notes")} error={errors.notes} {...form.register("notes")} />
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

      <Dialog open={Boolean(duplicate)} onOpenChange={(open) => !open && !forcing && setDuplicate(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("duplicate.title")}</DialogTitle>
            <DialogDescription>
              {duplicate ? t("duplicate.text", { name: duplicate.name, matchedBy: duplicate.matchedBy }) : null}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            {duplicate ? (
              <Button variant="outline" asChild>
                <Link href={`/app/${slug}/contacts/${duplicate.id}`} onClick={() => onOpenChange(false)}>
                  {t("duplicate.open")}
                </Link>
              </Button>
            ) : null}
            <Button onClick={saveAnyway} disabled={forcing}>
              {forcing ? <Spinner /> : null}
              {contact ? t("duplicate.saveAnyway") : t("duplicate.createAnyway")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
