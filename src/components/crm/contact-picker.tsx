"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { RecordPicker, type RecordPickerProps } from "@/components/crm/record-picker";
import { findContactOptions } from "@/server/deal-actions";
import type { ContactOption } from "@/server/contacts";

export type { ContactOption };

export function ContactPicker({ slug, ...props }: RecordPickerProps<ContactOption> & { slug: string }) {
  const t = useTranslations("app.picker");
  const search = useCallback((query: string) => findContactOptions(slug, query), [slug]);
  return (
    <RecordPicker
      {...props}
      search={search}
      searchPlaceholder={t("contactSearch")}
      notFound={t("noContacts")}
      hint={(option) => option.companyName}
    />
  );
}
