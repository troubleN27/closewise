import "server-only";
import { getTranslations } from "next-intl/server";
import { AccessError, requireWorkspace } from "@/lib/access";
import { parseCompanyFilters, parseContactFilters, parseDealFilters } from "@/lib/crm-filters";
import { csvFileName, csvResponse, toCsv } from "@/lib/csv/export";
import { toLocale } from "@/i18n/routing";
import { exportCompanies } from "@/server/companies";
import { exportContacts } from "@/server/contacts";
import { exportDeals } from "@/server/deals";
import { listPipelines, pickPipeline } from "@/server/pipelines";

const isoDate = (value: Date) => value.toISOString().slice(0, 10);

function accessErrorResponse(error: unknown) {
  if (error instanceof AccessError) {
    const status = error.code === "UNAUTHORIZED" ? 401 : error.code === "FORBIDDEN" ? 403 : 404;
    return new Response(null, { status });
  }
  throw error;
}

/** Contacts matching the list filters from the query string (SPEC §6.6). */
export async function contactsCsv(request: Request, params: { locale: string; workspace: string }) {
  try {
    const ctx = await requireWorkspace(params.workspace, { action: "csv.export" });
    const locale = toLocale(params.locale);
    const [t, tSource] = await Promise.all([
      getTranslations({ locale, namespace: "app.contacts.fields" }),
      getTranslations({ locale, namespace: "app.contacts.sources" }),
    ]);
    const filters = parseContactFilters(new URL(request.url).searchParams);
    const rows = await exportContacts(ctx, filters);
    const csv = toCsv(
      [
        t("firstName"),
        t("lastName"),
        t("email"),
        t("phone"),
        t("position"),
        t("company"),
        t("source"),
        t("tags"),
        t("owner"),
        t("createdAt"),
      ],
      rows.map((row) => [
        row.firstName,
        row.lastName,
        row.email,
        row.phone,
        row.position,
        row.companyName,
        row.source ? tSource(row.source) : null,
        row.tags.join("; "),
        row.ownerName,
        isoDate(row.createdAt),
      ]),
    );
    return csvResponse(csv, csvFileName("contacts"));
  } catch (error) {
    return accessErrorResponse(error);
  }
}

export async function companiesCsv(request: Request, params: { locale: string; workspace: string }) {
  try {
    const ctx = await requireWorkspace(params.workspace, { action: "csv.export" });
    const locale = toLocale(params.locale);
    const [t, tSize] = await Promise.all([
      getTranslations({ locale, namespace: "app.companies.fields" }),
      getTranslations({ locale, namespace: "app.companies.sizes" }),
    ]);
    const filters = parseCompanyFilters(new URL(request.url).searchParams);
    const rows = await exportCompanies(ctx, filters);
    const csv = toCsv(
      [
        t("name"),
        t("website"),
        t("industry"),
        t("size"),
        t("address"),
        t("owner"),
        t("contactCount"),
        t("createdAt"),
      ],
      rows.map((row) => [
        row.name,
        row.website,
        row.industry,
        row.size ? tSize(row.size) : null,
        row.address,
        row.ownerName,
        row.contactCount,
        isoDate(row.createdAt),
      ]),
    );
    return csvResponse(csv, csvFileName("companies"));
  } catch (error) {
    return accessErrorResponse(error);
  }
}

/** Deals of the selected pipeline matching the list filters (PRD §8.7). */
export async function dealsCsv(request: Request, params: { locale: string; workspace: string }) {
  try {
    const ctx = await requireWorkspace(params.workspace, { action: "csv.export" });
    const locale = toLocale(params.locale);
    const [t, tStatus, tSource, tReason] = await Promise.all([
      getTranslations({ locale, namespace: "app.deals.fields" }),
      getTranslations({ locale, namespace: "app.card.dealStatus" }),
      getTranslations({ locale, namespace: "app.contacts.sources" }),
      getTranslations({ locale, namespace: "app.deals.lostReasons" }),
    ]);
    const filters = parseDealFilters(new URL(request.url).searchParams);
    const pipeline = pickPipeline(await listPipelines(ctx), filters.pipeline);
    const rows = pipeline ? await exportDeals(ctx, pipeline.id, filters) : [];
    const csv = toCsv(
      [
        t("title"),
        t("amount"),
        t("currency"),
        t("pipeline"),
        t("stage"),
        t("status"),
        t("lostReason"),
        t("contact"),
        t("company"),
        t("owner"),
        t("expectedCloseDate"),
        t("source"),
        t("closedAt"),
        t("createdAt"),
      ],
      rows.map((row) => [
        row.title,
        Number(row.amount).toFixed(2),
        row.currency,
        pipeline?.name,
        row.stageName,
        tStatus(row.status),
        row.lostReason ? tReason(row.lostReason) : null,
        row.contactName,
        row.companyName,
        row.ownerName,
        row.expectedCloseDate,
        row.source && tSource.has(row.source as Parameters<typeof tSource.has>[0])
          ? tSource(row.source as Parameters<typeof tSource>[0])
          : row.source,
        row.closedAt ? isoDate(row.closedAt) : null,
        isoDate(row.createdAt),
      ]),
    );
    return csvResponse(csv, csvFileName("deals"));
  } catch (error) {
    return accessErrorResponse(error);
  }
}
