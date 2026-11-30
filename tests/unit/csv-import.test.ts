import { describe, expect, it } from "vitest";
import {
  detectMapping,
  IMPORT_MAX_ROWS,
  mapRow,
  normalizeHeader,
  parseCompanySize,
  parseCsv,
  parseSource,
  splitTags,
} from "@/lib/csv/import";

describe("CSV import parsing (SPEC §6.6)", () => {
  it("parses quoted values, semicolons and a BOM", () => {
    const result = parseCsv('﻿Имя;Email\n"Анна; мл.";anna@example.com\n');
    expect(result).toEqual({ ok: true, data: { headers: ["Имя", "Email"], rows: [["Анна; мл.", "anna@example.com"]] } });
  });

  it("rejects empty files and files over the row limit", () => {
    expect(parseCsv("first name\n")).toEqual({ ok: false, error: "empty" });
    const big = ["name", ...Array.from({ length: IMPORT_MAX_ROWS + 1 }, (_, i) => `n${i}`)].join("\n");
    expect(parseCsv(big)).toEqual({ ok: false, error: "tooManyRows" });
  });

  it("detects columns from RU and EN headers", () => {
    expect(normalizeHeader(" E-mail ")).toBe("e mail");
    expect(detectMapping("contacts", ["Имя", "Фамилия", "Эл. почта", "Телефон", "Компания", "Источник", "Теги"])).toEqual({
      firstName: 0,
      lastName: 1,
      email: 2,
      phone: 3,
      position: null,
      company: 4,
      source: 5,
      tags: 6,
      notes: null,
    });
    expect(detectMapping("companies", ["Company name", "Website", "Employees", "Notes"])).toMatchObject({
      name: 0,
      website: 1,
      size: 2,
      notes: 3,
      industry: null,
    });
  });

  it("our own export headers map back to the same fields", () => {
    const mapping = detectMapping("contacts", ["First name", "Last name", "Email", "Phone", "Job title", "Company", "Source", "Tags"]);
    expect(Object.values(mapping).filter((value) => value !== null)).toHaveLength(8);
  });

  it("maps a row by the chosen columns", () => {
    expect(mapRow([" Anna ", "x", "a@b.co"], { firstName: 0, email: 2, phone: null })).toEqual({
      firstName: "Anna",
      email: "a@b.co",
    });
  });

  it("reads sources, sizes and tags", () => {
    expect(parseSource("Рекомендация")).toBe("referral");
    expect(parseSource("cold outreach")).toBe("cold");
    expect(parseSource("website")).toBe("website");
    expect(parseSource("billboard")).toBeNull();
    expect(parseCompanySize("11–50 сотрудников")).toBe("11-50");
    expect(parseCompanySize("201–1,000 employees")).toBe("201-1000");
    expect(parseCompanySize("Более 1000 сотрудников")).toBe("1000+");
    expect(parseCompanySize("35")).toBe("11-50");
    expect(parseCompanySize("")).toBeNull();
    expect(splitTags("vip; b2b|new, ")).toEqual(["vip", "b2b", "new"]);
  });
});
