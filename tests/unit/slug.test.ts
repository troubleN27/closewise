import { describe, expect, it } from "vitest";
import { pickAvailableSlug, slugify, SLUG_MAX_LENGTH } from "@/lib/slug";

describe("slugify", () => {
  it("lowercases and joins words with dashes", () => {
    expect(slugify("Acme Studio")).toBe("acme-studio");
  });

  it("transliterates Cyrillic", () => {
    expect(slugify("Студия «Север»")).toBe("studiya-sever");
    expect(slugify("Щука и Ёж")).toBe("shchuka-i-ezh");
  });

  it("strips accents and symbols", () => {
    expect(slugify("Café & Co.!")).toBe("cafe-co");
  });

  it("falls back for empty, too short or reserved results", () => {
    expect(slugify("!!!")).toBe("workspace");
    expect(slugify("A")).toBe("workspace-a");
    expect(slugify("Settings")).toBe("workspace-settings");
  });

  it("limits length without a trailing dash", () => {
    const slug = slugify("word ".repeat(30));
    expect(slug.length).toBeLessThanOrEqual(SLUG_MAX_LENGTH);
    expect(slug.endsWith("-")).toBe(false);
  });
});

describe("pickAvailableSlug", () => {
  it("returns the base when free", () => {
    expect(pickAvailableSlug("acme", new Set())).toBe("acme");
  });

  it("adds the first free numeric suffix", () => {
    expect(pickAvailableSlug("acme", new Set(["acme", "acme-2"]))).toBe("acme-3");
  });

  it("keeps suffixed slugs within the length limit", () => {
    const base = "a".repeat(SLUG_MAX_LENGTH);
    const slug = pickAvailableSlug(base, new Set([base]));
    expect(slug).toHaveLength(SLUG_MAX_LENGTH);
    expect(slug.endsWith("-2")).toBe(true);
  });
});
