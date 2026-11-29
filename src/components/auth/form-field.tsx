"use client";

import type { ComponentProps } from "react";
import type { FieldError as RhfFieldError } from "react-hook-form";
import { useTranslations } from "next-intl";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type FormFieldProps = ComponentProps<typeof Input> & {
  id: string;
  label: string;
  description?: string;
  error?: RhfFieldError;
};

/** Labelled input with a translated validation message (zod messages are `validation.*` keys). */
export function FormField({ id, label, description, error, ...inputProps }: FormFieldProps) {
  const t = useTranslations("validation");
  const message = error?.message;
  const errorText = message && t.has(message as Parameters<typeof t.has>[0])
    ? t(message as Parameters<typeof t>[0])
    : message;

  return (
    <Field data-invalid={Boolean(error) || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input id={id} aria-invalid={Boolean(error) || undefined} {...inputProps} />
      {description && !error ? <FieldDescription>{description}</FieldDescription> : null}
      {errorText ? <FieldError>{errorText}</FieldError> : null}
    </Field>
  );
}
