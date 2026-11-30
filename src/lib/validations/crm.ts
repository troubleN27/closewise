import { z } from "zod";
import { COMPANY_SIZES, CONTACT_SOURCES, PAGE_SIZE } from "@/lib/crm-constants";

/** Error messages are translation keys from `validation.*`. */

export const MAX_TAGS = 20;
export const MAX_TAG_LENGTH = 40;
/** Bulk actions work on a selection from one page; a little headroom for multi-page selections. */
export const MAX_BULK_IDS = PAGE_SIZE * 4;

/** Empty strings and whitespace become `null` (optional text fields). */
export function optionalText(max: number) {
  return z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z.string().trim().max(max, "valueTooLong").nullable().optional(),
  ).transform((value) => value ?? null);
}

/** Optional uuid reference: "" / undefined → null. */
export const optionalId = z
  .preprocess((value) => (value === "" ? null : value), z.uuid().nullable().optional())
  .transform((value) => value ?? null);

/** Keeps "+" and digits only: used to compare phone numbers for duplicates. */
export function normalizePhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 5 ? digits : null;
}

/** Trims, drops empty and duplicate (case-insensitive) tags; accepts a comma-separated string too. */
export function normalizeTags(value: unknown): string[] {
  const list = typeof value === "string" ? value.split(",") : Array.isArray(value) ? value : [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of list) {
    if (typeof item !== "string") continue;
    const tag = item.trim().replace(/\s+/g, " ");
    if (!tag || seen.has(tag.toLowerCase())) continue;
    seen.add(tag.toLowerCase());
    result.push(tag);
  }
  return result;
}

const tagSchema = z.string().max(MAX_TAG_LENGTH, "tagTooLong");

const PHONE = /^[+\d\s().-]{5,40}$/;

export const contactSchema = z.object({
  firstName: z.string().trim().min(1, "firstNameRequired").max(80, "valueTooLong"),
  lastName: optionalText(80),
  email: z
    .preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? null : value),
      z.string().trim().toLowerCase().pipe(z.email("emailInvalid")).nullable().optional(),
    )
    .transform((value) => value ?? null),
  phone: z
    .preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? null : value),
      z.string().trim().regex(PHONE, "phoneInvalid").nullable().optional(),
    )
    .transform((value) => value ?? null),
  position: optionalText(100),
  companyId: optionalId,
  source: z
    .preprocess((value) => (value === "" ? null : value), z.enum(CONTACT_SOURCES).nullable().optional())
    .transform((value) => value ?? null),
  tags: z.preprocess(normalizeTags, z.array(tagSchema).max(MAX_TAGS, "tooManyTags")),
  ownerId: optionalId,
  notes: optionalText(5000),
});
export type ContactInput = z.input<typeof contactSchema>;
export type ContactData = z.output<typeof contactSchema>;

/** Accepts "example.com" and stores "https://example.com". */
function normalizeWebsite(value: unknown) {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export const companySchema = z.object({
  name: z.string().trim().min(1, "companyNameRequired").max(120, "valueTooLong"),
  website: z
    .preprocess(normalizeWebsite, z.url({ protocol: /^https?$/, error: "websiteInvalid" }).max(200, "valueTooLong").nullable().optional())
    .transform((value) => value ?? null),
  industry: optionalText(80),
  size: z
    .preprocess((value) => (value === "" ? null : value), z.enum(COMPANY_SIZES).nullable().optional())
    .transform((value) => value ?? null),
  address: optionalText(200),
  ownerId: optionalId,
  notes: optionalText(5000),
});
export type CompanyInput = z.input<typeof companySchema>;
export type CompanyData = z.output<typeof companySchema>;

export const NOTE_PARENTS = ["contact", "company", "deal"] as const;
export type NoteParent = (typeof NOTE_PARENTS)[number];

export const noteBodySchema = z.object({
  body: z.string().trim().min(1, "noteRequired").max(5000, "valueTooLong"),
});

export const addNoteSchema = noteBodySchema.extend({
  entityType: z.enum(NOTE_PARENTS),
  entityId: z.uuid(),
});

export const updateNoteSchema = noteBodySchema.extend({ id: z.uuid() });

export const idsSchema = z.array(z.uuid()).min(1).max(MAX_BULK_IDS);

export const bulkOwnerSchema = z.object({ ids: idsSchema, ownerId: z.uuid() });
export const bulkTagSchema = z.object({
  ids: idsSchema,
  tag: z.string().trim().min(1, "tagRequired").max(MAX_TAG_LENGTH, "tagTooLong"),
});
