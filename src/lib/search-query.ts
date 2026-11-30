/** Prefix tsquery from free text: "acme cor" → "acme:* & cor:*" (letters and digits only). */
export function prefixQuery(text: string): string | null {
  const words = text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .slice(0, 6);
  return words.length ? words.map((word) => `${word}:*`).join(" & ") : null;
}
