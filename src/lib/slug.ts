const CYRILLIC: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i",
  й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t",
  у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ъ: "", ы: "y", ь: "",
  э: "e", ю: "yu", я: "ya",
};

export const SLUG_MAX_LENGTH = 40;
const FALLBACK_SLUG = "workspace";

/** Paths under /app/ that must never be used as workspace slugs. */
const RESERVED_SLUGS = new Set(["new", "settings", "onboarding", "api", "admin"]);

export function slugify(input: string): string {
  const transliterated = Array.from(input.toLowerCase())
    .map((char) => CYRILLIC[char] ?? char)
    .join("")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "");

  const slug = transliterated
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/g, "");

  if (slug.length < 2 || RESERVED_SLUGS.has(slug)) {
    return slug ? `${FALLBACK_SLUG}-${slug}` : FALLBACK_SLUG;
  }
  return slug;
}

/** Returns `base`, or `base-2`, `base-3`… — the first candidate not in `taken`. */
export function pickAvailableSlug(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) return base;
  for (let suffix = 2; ; suffix++) {
    const tail = `-${suffix}`;
    const candidate = `${base.slice(0, SLUG_MAX_LENGTH - tail.length)}${tail}`;
    if (!taken.has(candidate)) return candidate;
  }
}
