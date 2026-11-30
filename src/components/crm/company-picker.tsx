"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { RecordPicker, type RecordPickerProps } from "@/components/crm/record-picker";
import { findCompanyOptions } from "@/server/contact-actions";

export type CompanyOption = { id: string; name: string };

export function CompanyPicker({ slug, ...props }: RecordPickerProps<CompanyOption> & { slug: string }) {
  const t = useTranslations("app.picker");
  const search = useCallback((query: string) => findCompanyOptions(slug, query), [slug]);
  return <RecordPicker {...props} search={search} searchPlaceholder={t("companySearch")} notFound={t("noCompanies")} />;
}
