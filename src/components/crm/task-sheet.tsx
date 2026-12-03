"use client";

import { useState } from "react";
import { Controller, useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { DateTimePicker } from "@/components/ui/date-picker";
import { FormField } from "@/components/auth/form-field";
import { CompanyPicker } from "@/components/crm/company-picker";
import { ContactPicker } from "@/components/crm/contact-picker";
import { DealPicker } from "@/components/crm/deal-picker";
import { OwnerSelect, type MemberOption } from "@/components/crm/owner-select";
import type { PickerOption } from "@/components/crm/record-picker";
import { TextareaField } from "@/components/crm/textarea-field";
import { useRouter } from "@/i18n/navigation";
import { useAuthErrorMessage } from "@/lib/auth-errors";
import { TASK_TYPES } from "@/lib/crm-constants";
import { isoToLocalInput, localInputToIso, taskFormSchema, type TaskFormData } from "@/lib/validations/deals";
import { createTask, updateTask } from "@/server/task-actions";

type FormValues = {
  title: string;
  type: string;
  dueAt: string;
  assigneeId: string | null;
  dealId: string | null;
  contactId: string | null;
  companyId: string | null;
  description: string;
};

export type EditableTask = {
  id: string;
  title: string;
  type: string;
  dueAt: Date | string | null;
  description: string | null;
  assigneeId: string | null;
  dealId: string | null;
  dealTitle: string | null;
  contactId: string | null;
  contactName: string | null;
  companyId: string | null;
  companyName: string | null;
};

/** Links prefilled when a task is created from a card (PRD §8.4). */
export type TaskDefaults = { deal?: PickerOption | null; contact?: PickerOption | null; company?: PickerOption | null };

type Props = {
  slug: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task?: EditableTask;
  members: MemberOption[];
  currentUserId: string;
  defaults?: TaskDefaults;
};

const option = (id: string | null, name: string | null): PickerOption | null => (id && name ? { id, name } : null);

/** Tomorrow 10:00 in the browser's time zone: a sensible default due date. */
function defaultDue() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(10, 0, 0, 0);
  return isoToLocalInput(date);
}

export function TaskSheet(props: Props) {
  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-lg">
        <TaskForm {...props} />
      </SheetContent>
    </Sheet>
  );
}

function TaskForm({ slug, onOpenChange, task, members, currentUserId, defaults }: Props) {
  const t = useTranslations("app.tasks");
  const tFields = useTranslations("app.tasks.fields");
  const tValidation = useTranslations("validation");
  const tTypes = useTranslations("app.tasks.types");
  const tPicker = useTranslations("app.picker");
  const tCommon = useTranslations("common");
  const errorMessage = useAuthErrorMessage();
  const router = useRouter();

  const [deal, setDeal] = useState(task ? option(task.dealId, task.dealTitle) : (defaults?.deal ?? null));
  const [contact, setContact] = useState(task ? option(task.contactId, task.contactName) : (defaults?.contact ?? null));
  const [company, setCompany] = useState(task ? option(task.companyId, task.companyName) : (defaults?.company ?? null));

  const form = useForm<FormValues, unknown, TaskFormData>({
    resolver: zodResolver(taskFormSchema) as unknown as Resolver<FormValues, unknown, TaskFormData>,
    defaultValues: {
      title: task?.title ?? "",
      type: task?.type ?? "call",
      dueAt: task ? isoToLocalInput(task.dueAt) : defaultDue(),
      assigneeId: task ? task.assigneeId : currentUserId,
      dealId: deal?.id ?? null,
      contactId: contact?.id ?? null,
      companyId: company?.id ?? null,
      description: task?.description ?? "",
    },
  });
  const { errors, isSubmitting } = form.formState;

  async function save(data: TaskFormData) {
    const input = { ...data, dueAt: localInputToIso(data.dueAt) };
    const result = task ? await updateTask(slug, task.id, input) : await createTask(slug, input);
    if (!result.ok) {
      toast.error(errorMessage({ code: result.error }));
      return;
    }
    toast.success(task ? t("saved") : t("created"));
    onOpenChange(false);
    router.refresh();
  }

  const setLink = (name: "dealId" | "contactId" | "companyId", value: PickerOption | null) =>
    form.setValue(name, value?.id ?? null, { shouldDirty: true });

  return (
    <>
      <SheetHeader className="border-b">
        <SheetTitle>{task ? t("editTitle") : t("createTitle")}</SheetTitle>
        <SheetDescription>{t("sheetDescription")}</SheetDescription>
      </SheetHeader>
      <form onSubmit={form.handleSubmit(save)} noValidate className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 overflow-y-auto p-4">
          <fieldset disabled={isSubmitting} className="contents">
            <FieldGroup>
              <FormField id="task-title" label={tFields("title")} autoComplete="off" error={errors.title} {...form.register("title")} />
              {/* One column: the due date picker (date + time) needs the full width. */}
              <div className="grid gap-4">
                <Field>
                  <FieldLabel htmlFor="task-type">{tFields("type")}</FieldLabel>
                  <Controller
                    control={form.control}
                    name="type"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger id="task-type" className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TASK_TYPES.map((type) => (
                            <SelectItem key={type} value={type}>
                              {tTypes(type)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </Field>
                <Field data-invalid={Boolean(errors.dueAt) || undefined}>
                  <FieldLabel htmlFor="task-due">{tFields("dueAt")}</FieldLabel>
                  <Controller
                    control={form.control}
                    name="dueAt"
                    render={({ field }) => (
                      <DateTimePicker id="task-due" value={field.value ?? ""} onChange={field.onChange} aria-invalid={Boolean(errors.dueAt) || undefined} />
                    )}
                  />
                  {errors.dueAt?.message ? <FieldError>{tValidation(errors.dueAt.message as never)}</FieldError> : null}
                </Field>
              </div>
              <Field>
                <FieldLabel htmlFor="task-assignee">{tFields("assignee")}</FieldLabel>
                <Controller
                  control={form.control}
                  name="assigneeId"
                  render={({ field }) => (
                    <OwnerSelect
                      id="task-assignee"
                      members={members}
                      currentUserId={currentUserId}
                      value={field.value}
                      onChange={field.onChange}
                      emptyLabel={tPicker("noOwner")}
                    />
                  )}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="task-deal">{tFields("deal")}</FieldLabel>
                <DealPicker
                  slug={slug}
                  id="task-deal"
                  value={deal}
                  emptyLabel={tPicker("noDeal")}
                  onChange={(value) => {
                    setDeal(value);
                    setLink("dealId", value);
                    // A deal brings its contact and company along unless they are already chosen.
                    if (value?.contactId && value.contactName && !form.getValues("contactId")) {
                      const next = { id: value.contactId, name: value.contactName };
                      setContact(next);
                      setLink("contactId", next);
                    }
                    if (value?.companyId && value.companyName && !form.getValues("companyId")) {
                      const next = { id: value.companyId, name: value.companyName };
                      setCompany(next);
                      setLink("companyId", next);
                    }
                  }}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="task-contact">{tFields("contact")}</FieldLabel>
                  <ContactPicker
                    slug={slug}
                    id="task-contact"
                    value={contact}
                    emptyLabel={tPicker("noContact")}
                    onChange={(value) => {
                      setContact(value);
                      setLink("contactId", value);
                    }}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="task-company">{tFields("company")}</FieldLabel>
                  <CompanyPicker
                    slug={slug}
                    id="task-company"
                    value={company}
                    emptyLabel={tPicker("noCompany")}
                    onChange={(value) => {
                      setCompany(value);
                      setLink("companyId", value);
                    }}
                  />
                </Field>
              </div>
              <TextareaField id="task-description" label={tFields("description")} error={errors.description} {...form.register("description")} />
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
