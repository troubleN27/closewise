import { describe, expect, it } from "vitest";
import { diffFields } from "@/lib/changes";
import { BOM, safeCell, toCsv } from "@/lib/csv/export";
import { hasActiveFilters, parseCompanyFilters, parseContactFilters, updateQuery } from "@/lib/crm-filters";
import {
  bulkTagSchema,
  companySchema,
  contactSchema,
  normalizePhone,
  normalizeTags,
} from "@/lib/validations/crm";

const UUID = "2b1f6f6e-8c1a-4d7e-9a43-0c5c1f3e9d11";

describe("contact validation", () => {
  it("requires a first name and turns empty optional fields into null", () => {
    expect(contactSchema.safeParse({ firstName: "  ", tags: "" }).success).toBe(false);
    const parsed = contactSchema.parse({
      firstName: " Мария ",
      lastName: "",
      email: "",
      phone: "",
      position: "",
      companyId: "",
      source: "",
      tags: "",
      ownerId: "",
      notes: "",
    });
    expect(parsed).toEqual({
      firstName: "Мария",
      lastName: null,
      email: null,
      phone: null,
      position: null,
      companyId: null,
      source: null,
      tags: [],
      ownerId: null,
      notes: null,
    });
  });

  it("lowercases email and validates email, phone, source and ids", () => {
    expect(contactSchema.parse({ firstName: "A", email: " Maria@Example.COM ", tags: [] }).email).toBe("maria@example.com");
    expect(contactSchema.safeParse({ firstName: "A", email: "not-an-email", tags: [] }).success).toBe(false);
    expect(contactSchema.safeParse({ firstName: "A", phone: "call me", tags: [] }).success).toBe(false);
    expect(contactSchema.safeParse({ firstName: "A", phone: "+7 (999) 123-45-67", tags: [] }).success).toBe(true);
    expect(contactSchema.safeParse({ firstName: "A", source: "tv", tags: [] }).success).toBe(false);
    expect(contactSchema.safeParse({ firstName: "A", companyId: "x", tags: [] }).success).toBe(false);
    expect(contactSchema.parse({ firstName: "A", companyId: UUID, tags: [] }).companyId).toBe(UUID);
  });

  it("limits tags", () => {
    const many = Array.from({ length: 21 }, (_, i) => `t${i}`);
    expect(contactSchema.safeParse({ firstName: "A", tags: many }).success).toBe(false);
    expect(contactSchema.safeParse({ firstName: "A", tags: ["x".repeat(41)] }).success).toBe(false);
  });
});

describe("normalization", () => {
  it("normalizes phones to digits for duplicate checks", () => {
    expect(normalizePhone("+7 (999) 123-45-67")).toBe("79991234567");
    expect(normalizePhone("+7 999 1234567")).toBe("79991234567");
    expect(normalizePhone("12")).toBeNull();
    expect(normalizePhone(null)).toBeNull();
  });

  it("trims and de-duplicates tags case-insensitively, from a string or an array", () => {
    expect(normalizeTags("VIP, партнёр, vip,  ,  новый   клиент ")).toEqual(["VIP", "партнёр", "новый клиент"]);
    expect(normalizeTags(["a", "A", 3, "b"])).toEqual(["a", "b"]);
    expect(normalizeTags(undefined)).toEqual([]);
  });
});

describe("company validation", () => {
  it("adds https:// to a bare website and rejects other protocols", () => {
    expect(companySchema.parse({ name: "Acme", website: "acme.com" }).website).toBe("https://acme.com");
    expect(companySchema.parse({ name: "Acme", website: "http://acme.com" }).website).toBe("http://acme.com");
    expect(companySchema.safeParse({ name: "Acme", website: "javascript:alert(1)" }).success).toBe(false);
    expect(companySchema.parse({ name: "Acme", website: "" }).website).toBeNull();
  });

  it("accepts only known sizes", () => {
    expect(companySchema.parse({ name: "Acme", size: "11-50" }).size).toBe("11-50");
    expect(companySchema.safeParse({ name: "Acme", size: "huge" }).success).toBe(false);
    expect(companySchema.safeParse({ name: " " }).success).toBe(false);
  });

  it("validates bulk tag input", () => {
    expect(bulkTagSchema.safeParse({ ids: [], tag: "x" }).success).toBe(false);
    expect(bulkTagSchema.safeParse({ ids: [UUID], tag: " " }).success).toBe(false);
    expect(bulkTagSchema.safeParse({ ids: [UUID], tag: "vip" }).success).toBe(true);
  });
});

describe("list filters", () => {
  it("parses valid contact filters and drops malformed ones", () => {
    const filters = parseContactFilters({
      q: "  ivan ",
      owner: UUID.toUpperCase(),
      tag: "VIP",
      source: "ads",
      company: "nope",
      from: "2026-01-01",
      to: "2026-13-45",
      sort: "email",
      dir: "asc",
      page: "3",
    });
    expect(filters).toEqual({
      q: "ivan",
      owner: UUID,
      tag: "VIP",
      source: "ads",
      company: undefined,
      from: "2026-01-01",
      to: undefined,
      sort: "email",
      dir: "asc",
      page: 3,
    });
  });

  it("falls back to defaults", () => {
    const filters = parseCompanyFilters(new URLSearchParams("sort=hack&dir=sideways&page=-1&size=huge"));
    expect(filters).toMatchObject({ sort: "createdAt", dir: "desc", page: 1, size: undefined });
    expect(hasActiveFilters(filters)).toBe(false);
    expect(hasActiveFilters(parseCompanyFilters({ industry: "IT" }))).toBe(true);
  });

  it("updates the query and resets the page when filters change", () => {
    const current = new URLSearchParams("q=a&page=4&sort=name");
    expect(updateQuery(current, { tag: "vip" }).toString()).toBe("q=a&sort=name&tag=vip");
    expect(updateQuery(current, { q: null }).toString()).toBe("sort=name");
    expect(updateQuery(current, { page: "5" }).toString()).toBe("q=a&page=5&sort=name");
  });
});

describe("CSV export", () => {
  it("starts with a BOM, uses CRLF and escapes quotes, commas and line breaks", () => {
    const csv = toCsv(["Имя", "Заметка"], [["Мария", 'Сказала "да", перезвонить\nзавтра'], ["Иван", null]]);
    expect(csv.startsWith(BOM)).toBe(true);
    expect(csv.slice(1)).toBe('Имя,Заметка\r\nМария,"Сказала ""да"", перезвонить\nзавтра"\r\nИван,');
  });

  it("neutralizes formulas but keeps phone numbers", () => {
    expect(safeCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(safeCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(safeCell("-2+3+cmd")).toBe("'-2+3+cmd");
    expect(safeCell("+7 (999) 123-45-67")).toBe("+7 (999) 123-45-67");
    expect(safeCell(42)).toBe("42");
    expect(safeCell(undefined)).toBe("");
  });
});

describe("activity changes", () => {
  it("lists only changed tracked fields, comparing arrays by value", () => {
    const before: { firstName: string; email: string | null; tags: string[]; notes: string } = {
      firstName: "Мария",
      email: null,
      tags: ["a"],
      notes: "x",
    };
    const after = { firstName: "Мария", email: "m@x.ru", tags: ["a"], notes: "y" };
    expect(diffFields(before, after, ["firstName", "email", "tags"])).toEqual([{ field: "email", from: null, to: "m@x.ru" }]);
    expect(diffFields(before, { tags: ["a", "b"] }, ["tags"])).toEqual([{ field: "tags", from: ["a"], to: ["a", "b"] }]);
  });
});
