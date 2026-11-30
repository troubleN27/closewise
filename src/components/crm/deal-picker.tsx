"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { RecordPicker, type RecordPickerProps } from "@/components/crm/record-picker";
import { findDealOptions } from "@/server/deal-actions";
import type { DealOption } from "@/server/deals";

export type { DealOption };

export function DealPicker({ slug, ...props }: RecordPickerProps<DealOption> & { slug: string }) {
  const t = useTranslations("app.picker");
  const search = useCallback((query: string) => findDealOptions(slug, query), [slug]);
  return (
    <RecordPicker
      {...props}
      search={search}
      searchPlaceholder={t("dealSearch")}
      notFound={t("noDeals")}
      hint={(option) => option.contactName || option.companyName}
    />
  );
}
