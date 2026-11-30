"use client";

import type { ComponentProps } from "react";
import type { FieldError as RhfFieldError } from "react-hook-form";
import { useTranslations } from "next-intl";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";

type Props = ComponentProps<typeof Textarea> & { id: string; label: string; error?: RhfFieldError };

/** Labelled textarea with a translated validation message (`validation.*` keys). */
export function TextareaField({ id, label, error, ...props }: Props) {
  const t = useTranslations("validation");
  const message = error?.message;
  const text = message && t.has(message as Parameters<typeof t.has>[0]) ? t(message as Parameters<typeof t>[0]) : message;
  return (
    <Field data-invalid={Boolean(error) || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea id={id} rows={4} aria-invalid={Boolean(error) || undefined} {...props} />
      {text ? <FieldError>{text}</FieldError> : null}
    </Field>
  );
}
