import Papa from "papaparse";

/** UTF-8 byte order mark: makes Excel open Cyrillic CSV correctly (SPEC §6.6). */
export const BOM = "﻿";

export type CsvValue = string | number | null | undefined;

/**
 * Neutralizes spreadsheet formulas (CSV injection): a cell starting with =, @, tab or CR,
 * or with +/- not followed by a plain number (phones like "+7 999…" stay as they are).
 */
export function safeCell(value: CsvValue): string {
  if (value === null || value === undefined) return "";
  const text = String(value);
  if (/^[=@\t\r]/.test(text) || /^[+-](?![\d\s().-]+$)/.test(text)) return `'${text}`;
  return text;
}

/** CSV document with a header row, BOM and CRLF line endings. */
export function toCsv(headers: string[], rows: CsvValue[][]): string {
  return BOM + Papa.unparse({ fields: headers, data: rows.map((row) => row.map(safeCell)) }, { newline: "\r\n" });
}

/** `contacts-2026-11-30.csv` */
export function csvFileName(prefix: string, date = new Date()) {
  return `${prefix}-${date.toISOString().slice(0, 10)}.csv`;
}

export function csvResponse(body: string, fileName: string) {
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "no-store",
    },
  });
}
