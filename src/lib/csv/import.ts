import Papa from "papaparse";
import { COMPANY_SIZES, CONTACT_SOURCES, type CompanySize, type ContactSource } from "@/lib/crm-constants";

/**
 * CSV import helpers (SPEC §6.6). Pure module: the browser parses the file and maps columns,
 * the server validates every row again with the same zod schemas.
 */
export const IMPORT_MAX_BYTES = 5 * 1024 * 1024;
export const IMPORT_MAX_ROWS = 5000;
/** Rows sent to the server per request; each batch is imported in one transaction. */
export const IMPORT_BATCH_SIZE = 250;
export const PREVIEW_ROWS = 10;

export const IMPORT_ENTITIES = ["contacts", "companies"] as const;
export type ImportEntity = (typeof IMPORT_ENTITIES)[number];

export const CONTACT_IMPORT_FIELDS = [
  "firstName",
  "lastName",
  "email",
  "phone",
  "position",
  "company",
  "source",
  "tags",
  "notes",
] as const;
export const COMPANY_IMPORT_FIELDS = ["name", "website", "industry", "size", "address", "notes"] as const;

export type ContactImportField = (typeof CONTACT_IMPORT_FIELDS)[number];
export type CompanyImportField = (typeof COMPANY_IMPORT_FIELDS)[number];
export type ImportField = ContactImportField | CompanyImportField;

export function importFields(entity: ImportEntity): readonly ImportField[] {
  return entity === "contacts" ? CONTACT_IMPORT_FIELDS : COMPANY_IMPORT_FIELDS;
}

/** Required field of each entity (the rest are optional). */
export const REQUIRED_FIELD: Record<ImportEntity, ImportField> = { contacts: "firstName", companies: "name" };

/** Header names recognised automatically, RU and EN (compared lowercased, without punctuation). */
const HEADER_ALIASES: Record<ImportEntity, Partial<Record<ImportField, string[]>>> = {
  contacts: {
    firstName: ["first name", "firstname", "given name", "name", "имя", "имя клиента"],
    lastName: ["last name", "lastname", "surname", "family name", "фамилия"],
    email: ["email", "e mail", "email address", "mail", "почта", "эл почта", "электронная почта"],
    phone: ["phone", "phone number", "mobile", "tel", "telephone", "телефон", "тел", "мобильный"],
    position: ["position", "job title", "title", "role", "должность"],
    company: ["company", "company name", "organization", "organisation", "компания", "организация"],
    source: ["source", "lead source", "источник"],
    tags: ["tags", "tag", "labels", "теги", "тег", "метки"],
    notes: ["notes", "note", "comment", "comments", "заметка", "заметки", "комментарий"],
  },
  companies: {
    name: ["name", "company", "company name", "organization", "название", "компания", "организация"],
    website: ["website", "site", "web", "url", "domain", "сайт", "веб сайт", "домен"],
    industry: ["industry", "sector", "отрасль", "сфера"],
    size: ["size", "employees", "company size", "размер", "сотрудники", "численность"],
    address: ["address", "location", "адрес"],
    notes: ["notes", "note", "comment", "comments", "заметка", "заметки", "комментарий"],
  },
};

export function normalizeHeader(header: string): string {
  return header
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Column index per field (`null` — not imported). Each column is used at most once. */
export type ColumnMapping = Partial<Record<ImportField, number | null>>;

export function detectMapping(entity: ImportEntity, headers: string[]): ColumnMapping {
  const normalized = headers.map(normalizeHeader);
  const used = new Set<number>();
  const mapping: ColumnMapping = {};
  for (const field of importFields(entity)) {
    const aliases = HEADER_ALIASES[entity][field] ?? [];
    const index = normalized.findIndex((header, i) => !used.has(i) && aliases.includes(header));
    mapping[field] = index >= 0 ? index : null;
    if (index >= 0) used.add(index);
  }
  return mapping;
}

export type ParsedCsv = { headers: string[]; rows: string[][] };

export type ParseError = "empty" | "tooManyRows" | "invalid";

/** Parses CSV text (any delimiter, quoted values, BOM) into a header row and data rows. */
export function parseCsv(text: string): { ok: true; data: ParsedCsv } | { ok: false; error: ParseError } {
  const result = Papa.parse<string[]>(text.replace(/^﻿/, ""), { skipEmptyLines: "greedy" });
  if (result.errors.some((error) => error.type === "Delimiter" && result.data.length === 0)) {
    return { ok: false, error: "invalid" };
  }
  const [headerRow, ...rows] = result.data;
  if (!headerRow || rows.length === 0) return { ok: false, error: "empty" };
  if (rows.length > IMPORT_MAX_ROWS) return { ok: false, error: "tooManyRows" };
  return { ok: true, data: { headers: headerRow.map((cell) => cell.trim()), rows } };
}

/** Values of one row by field, as text (empty cells become ""). */
export type ImportValues = Partial<Record<ImportField, string>>;

export function mapRow(row: string[], mapping: ColumnMapping): ImportValues {
  const values: ImportValues = {};
  for (const [field, index] of Object.entries(mapping) as [ImportField, number | null][]) {
    if (index === null || index === undefined) continue;
    values[field] = (row[index] ?? "").trim();
  }
  return values;
}

const SOURCE_LABELS: Record<ContactSource, string[]> = {
  website: ["website", "site", "web", "сайт"],
  referral: ["referral", "recommendation", "рекомендация"],
  ads: ["ads", "ad", "advertising", "реклама"],
  cold: ["cold", "cold outreach", "cold call", "холодный контакт", "холодный"],
  other: ["other", "другое"],
};

/** Source code from a code or a RU/EN label; unknown values are left empty. */
export function parseSource(value: string | undefined): ContactSource | null {
  const text = normalizeHeader(value ?? "");
  if (!text) return null;
  for (const source of CONTACT_SOURCES) {
    if (source === text || SOURCE_LABELS[source].includes(text)) return source;
  }
  return null;
}

/** Company size from a range ("11-50", "11–50 employees") or a single headcount. */
export function parseCompanySize(value: string | undefined): CompanySize | null {
  const text = (value ?? "").replace(/[–—]/g, "-").replace(/[\s,]/g, "");
  if (!text) return null;
  const range = text.match(/(\d+)-(\d+)/);
  if (range) {
    const code = `${range[1]}-${range[2]}`;
    if ((COMPANY_SIZES as readonly string[]).includes(code)) return code as CompanySize;
  }
  const single = text.match(/\d+/);
  if (!single) return null;
  const count = Number(single[0]);
  if (/\+|более|more|over/i.test(value ?? "") && count >= 1000) return "1000+";
  if (count <= 10) return "1-10";
  if (count <= 50) return "11-50";
  if (count <= 200) return "51-200";
  if (count <= 1000) return "201-1000";
  return "1000+";
}

/** Tags separated by commas, semicolons or vertical bars. */
export function splitTags(value: string | undefined): string[] {
  return (value ?? "").split(/[,;|]/).map((tag) => tag.trim()).filter(Boolean);
}

/** One failed row of the report, with the 1-based line number of the file (header = line 1). */
export type ImportRowError = { line: number; reason: string };

export type ImportReport = {
  created: number;
  duplicates: number;
  companiesCreated: number;
  errors: ImportRowError[];
};
