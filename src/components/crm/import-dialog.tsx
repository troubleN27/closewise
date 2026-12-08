"use client";

import { GuestLocked } from "@/components/app/guest-locked";
import { DownloadIcon, FileUpIcon, UploadIcon } from "lucide-react";
import Papa from "papaparse";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import { useActionError, useUpgrade } from "@/components/billing/upgrade-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useRouter } from "@/i18n/navigation";
import {
  detectMapping,
  IMPORT_BATCH_SIZE,
  IMPORT_MAX_BYTES,
  IMPORT_MAX_ROWS,
  importFields,
  mapRow,
  parseCsv,
  PREVIEW_ROWS,
  REQUIRED_FIELD,
  type ColumnMapping,
  type ImportEntity,
  type ImportField,
  type ImportReport,
  type ParsedCsv,
} from "@/lib/csv/import";
import { BOM } from "@/lib/csv/export";
import { importBatch } from "@/server/import-actions";

/** Who may import: not at all (role), only after upgrading (Free), or now (Pro, admin+). */
export type ImportMode = "none" | "guest" | "upgrade" | "enabled";

const SKIP = "__skip__";

type Step =
  | { name: "upload"; error?: string }
  | { name: "map"; file: string; csv: ParsedCsv; mapping: ColumnMapping }
  | { name: "importing"; done: number; total: number }
  | { name: "report"; report: ImportReport; csv: ParsedCsv };

export function ImportButton({ slug, entity, mode }: { slug: string; entity: ImportEntity; mode: ImportMode }) {
  const t = useTranslations("app.import");
  const openUpgrade = useUpgrade();
  const [open, setOpen] = useState(false);
  if (mode === "none") return null;
  if (mode === "guest") {
    return (
      <GuestLocked>
        <Button variant="accent" disabled>
          <UploadIcon aria-hidden />
          <span className="hidden sm:inline">{t("button")}</span>
        </Button>
      </GuestLocked>
    );
  }
  return (
    <>
      <Button variant="accent" onClick={() => (mode === "upgrade" ? openUpgrade("csvImport") : setOpen(true))}>
        <UploadIcon aria-hidden />
        <span className="hidden sm:inline">{t("button")}</span>
        <span className="sr-only sm:hidden">{t("button")}</span>
      </Button>
      {mode === "enabled" ? <ImportDialog slug={slug} entity={entity} open={open} onOpenChange={setOpen} /> : null}
    </>
  );
}

/** CSV import wizard (SPEC §6.6): upload → match columns → preview 10 rows → import in batches → report. */
function ImportDialog({
  slug,
  entity,
  open,
  onOpenChange,
}: {
  slug: string;
  entity: ImportEntity;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("app.import");
  const tFields = useTranslations(entity === "contacts" ? "app.contacts.fields" : "app.companies.fields");
  const tValidation = useTranslations("validation");
  const showError = useActionError();
  const router = useRouter();
  const inputId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>({ name: "upload" });

  const fields = importFields(entity);
  const required = REQUIRED_FIELD[entity];
  const fieldLabel = (field: ImportField) => tFields(field as Parameters<typeof tFields>[0]);
  const reasonLabel = (reason: string) =>
    tValidation.has(reason as Parameters<typeof tValidation.has>[0])
      ? tValidation(reason as Parameters<typeof tValidation>[0])
      : t("invalidRow");

  function close(next: boolean) {
    if (step.name === "importing") return;
    onOpenChange(next);
    if (!next) {
      if (step.name === "report") router.refresh();
      setStep({ name: "upload" });
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > IMPORT_MAX_BYTES) {
      setStep({ name: "upload", error: t("errors.tooLarge") });
      return;
    }
    const parsed = parseCsv(await file.text());
    if (!parsed.ok) {
      setStep({ name: "upload", error: t(`errors.${parsed.error}`, { max: IMPORT_MAX_ROWS }) });
      return;
    }
    setStep({ name: "map", file: file.name, csv: parsed.data, mapping: detectMapping(entity, parsed.data.headers) });
  }

  async function runImport(csv: ParsedCsv, mapping: ColumnMapping) {
    const rows = csv.rows.map((row, index) => ({ line: index + 2, values: mapRow(row, mapping) }));
    const total: ImportReport = { created: 0, duplicates: 0, companiesCreated: 0, errors: [] };
    setStep({ name: "importing", done: 0, total: rows.length });
    for (let start = 0; start < rows.length; start += IMPORT_BATCH_SIZE) {
      const batch = rows.slice(start, start + IMPORT_BATCH_SIZE);
      const result = await importBatch(slug, { entity, rows: batch });
      if (!result.ok) {
        showError(result);
        // Rows of this and later batches were not imported.
        for (const row of rows.slice(start)) total.errors.push({ line: row.line, reason: "notImported" });
        break;
      }
      total.created += result.data.created;
      total.duplicates += result.data.duplicates;
      total.companiesCreated += result.data.companiesCreated;
      total.errors.push(...result.data.errors);
      setStep({ name: "importing", done: Math.min(start + batch.length, rows.length), total: rows.length });
    }
    setStep({ name: "report", report: total, csv });
  }

  function downloadErrors(report: ImportReport, csv: ParsedCsv) {
    const body = Papa.unparse({
      fields: [t("errorFile.line"), t("errorFile.reason"), ...csv.headers],
      data: report.errors.map((error) => [
        String(error.line),
        error.reason === "notImported" ? t("notImported") : reasonLabel(error.reason),
        ...(csv.rows[error.line - 2] ?? []),
      ]),
    });
    const url = URL.createObjectURL(new Blob([BOM + body], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${entity}-import-errors.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t(`title.${entity}`)}</DialogTitle>
          <DialogDescription>{t("description", { max: IMPORT_MAX_ROWS })}</DialogDescription>
        </DialogHeader>

        {step.name === "upload" ? (
          <div className="grid gap-3">
            <label
              htmlFor={inputId}
              className="grid cursor-pointer justify-items-center gap-2 rounded-2xl border border-dashed border-white/15 bg-surface-2/60 p-8 text-center transition-colors hover:border-primary/40 hover:bg-primary/[0.03] focus-within:ring-2 focus-within:ring-ring"
            >
              <FileUpIcon className="size-8 text-muted-foreground" aria-hidden />
              <span className="font-medium">{t("chooseFile")}</span>
              <span className="text-sm text-muted-foreground">{t("fileHint")}</span>
              <input
                ref={fileInput}
                id={inputId}
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={(event) => {
                  void onFile(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
            </label>
            {step.error ? (
              <p role="alert" className="text-sm text-destructive">
                {step.error}
              </p>
            ) : null}
          </div>
        ) : null}

        {step.name === "map" ? (
          <div className="grid gap-5">
            <p className="text-sm text-muted-foreground">
              {t("fileSummary", { file: step.file, count: step.csv.rows.length })}
            </p>
            <fieldset className="grid gap-3 sm:grid-cols-2">
              <legend className="mb-2 text-sm font-medium">{t("mapping")}</legend>
              {fields.map((field) => {
                const value = step.mapping[field];
                return (
                  <label key={field} className="grid gap-1.5 text-sm">
                    <span>
                      {fieldLabel(field)}
                      {field === required ? <span className="text-destructive"> *</span> : null}
                    </span>
                    <Select
                      value={value === null || value === undefined ? SKIP : String(value)}
                      onValueChange={(next) =>
                        setStep({ ...step, mapping: { ...step.mapping, [field]: next === SKIP ? null : Number(next) } })
                      }
                    >
                      <SelectTrigger className="w-full" aria-label={fieldLabel(field)}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={SKIP}>{t("skipColumn")}</SelectItem>
                        {step.csv.headers.map((header, index) => (
                          <SelectItem key={index} value={String(index)}>
                            {header || t("column", { number: index + 1 })}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </label>
                );
              })}
            </fieldset>

            <div className="grid gap-2">
              <h3 className="text-sm font-medium">{t("preview", { count: Math.min(PREVIEW_ROWS, step.csv.rows.length) })}</h3>
              <div className="overflow-x-auto rounded-xl ring-1 ring-white/[0.08]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {fields
                        .filter((field) => step.mapping[field] !== null && step.mapping[field] !== undefined)
                        .map((field) => (
                          <TableHead key={field}>{fieldLabel(field)}</TableHead>
                        ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {step.csv.rows.slice(0, PREVIEW_ROWS).map((row, index) => {
                      const values = mapRow(row, step.mapping);
                      return (
                        <TableRow key={index}>
                          {fields
                            .filter((field) => step.mapping[field] !== null && step.mapping[field] !== undefined)
                            .map((field) => (
                              <TableCell key={field} className="max-w-48 truncate">
                                {values[field] || "—"}
                              </TableCell>
                            ))}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setStep({ name: "upload" })}>
                {t("back")}
              </Button>
              <Button
                disabled={step.mapping[required] === null || step.mapping[required] === undefined}
                onClick={() => void runImport(step.csv, step.mapping)}
              >
                {t("start", { count: step.csv.rows.length })}
              </Button>
            </DialogFooter>
            {step.mapping[required] === null || step.mapping[required] === undefined ? (
              <p className="text-sm text-destructive">{t("requiredMissing", { field: fieldLabel(required) })}</p>
            ) : null}
          </div>
        ) : null}

        {step.name === "importing" ? (
          <div role="status" aria-live="polite" className="grid gap-3 py-4">
            <div className="flex items-center gap-2 text-sm">
              <Spinner />
              {t("progress", { done: step.done, total: step.total })}
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full bg-primary transition-[width]"
                style={{ width: `${step.total ? (step.done / step.total) * 100 : 0}%` }}
              />
            </div>
          </div>
        ) : null}

        {step.name === "report" ? (
          <div className="grid gap-4">
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(
                [
                  ["created", step.report.created],
                  ["duplicates", step.report.duplicates],
                  ["failed", step.report.errors.length],
                  ...(entity === "contacts" ? ([["companiesCreated", step.report.companiesCreated]] as const) : []),
                ] as const
              ).map(([key, value]) => (
                <div key={key} className="rounded-xl bg-surface-2 p-3 ring-1 ring-white/[0.06]">
                  <dt className="text-xs text-muted-foreground">{t(`report.${key}`)}</dt>
                  <dd className="text-xl font-semibold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
            {step.report.errors.length > 0 ? (
              <div className="grid gap-2">
                <h3 className="text-sm font-medium">{t("report.errorsTitle")}</h3>
                <ul className="grid max-h-48 gap-1 overflow-y-auto rounded-xl bg-surface-2 p-3 text-sm ring-1 ring-white/[0.06]">
                  {step.report.errors.slice(0, 50).map((error) => (
                    <li key={error.line}>
                      {t("report.errorLine", {
                        line: error.line,
                        reason: error.reason === "notImported" ? t("notImported") : reasonLabel(error.reason),
                      })}
                    </li>
                  ))}
                </ul>
                <Button variant="outline" className="w-fit" onClick={() => downloadErrors(step.report, step.csv)}>
                  <DownloadIcon aria-hidden />
                  {t("report.download")}
                </Button>
              </div>
            ) : null}
            <DialogFooter>
              <Button onClick={() => close(false)}>{t("done")}</Button>
            </DialogFooter>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
