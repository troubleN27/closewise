import type { TaskType } from "@/lib/crm-constants";

/**
 * Extra colors (SPEC §10) next to the brand gradient: Lemon, Azure, Moss and Scarlet (stage order).
 * Flat colors are for text and small icons; gradients are for fills, lines and chip borders.
 * Class strings are written out in full so Tailwind can find them.
 */
export type Tone = "azure" | "lemon" | "scarlet" | "moss" | "brand";

/** Tones for things that only need to differ from each other (tags, people). */
// Scarlet is left out on purpose: next to the red "overdue" status it would read as an error.
const ROTATION: readonly Tone[] = ["azure", "lemon", "moss"];

/** Text color of a tone. */
export const TONE_TEXT: Record<Tone, string> = {
  azure: "text-tone-azure",
  lemon: "text-tone-lemon",
  scarlet: "text-tone-scarlet",
  moss: "text-tone-moss",
  brand: "text-primary",
};

/** Chip look: flat text on a tinted fill inside a gradient hairline (tags, roles, labels). */
export const TONE_CHIP: Record<Tone, string> = {
  azure: "tone-chip-azure",
  lemon: "tone-chip-lemon",
  scarlet: "tone-chip-scarlet",
  moss: "tone-chip-moss",
  brand: "tone-chip-brand",
};

/** Gradient fill with black text on top (avatars, stage lines, icon tiles). */
export const TONE_FILL: Record<Tone, string> = {
  azure: "tone-fill-azure text-black",
  lemon: "tone-fill-lemon text-black",
  scarlet: "tone-fill-scarlet text-black",
  moss: "tone-fill-moss text-black",
  brand: "brand-fill text-black",
};

/** Vertical gradient for chart columns, as an inline `background` value. */
export const TONE_COLUMN: Record<Tone, string> = {
  azure: "linear-gradient(180deg, #2f6bff, #00c9ff)",
  lemon: "linear-gradient(180deg, #fff27a, #c8ff4d)",
  scarlet: "linear-gradient(180deg, #ff6a5c, #f0261b)",
  moss: "linear-gradient(180deg, #68b014, #3a730a)",
  brand: "linear-gradient(180deg, #92fe9d, #00c9ff)",
};

/** Same text always gets the same tone (tags, people). */
export function toneOf(text: string): Tone {
  let hash = 0;
  for (const char of text) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return ROTATION[hash % ROTATION.length];
}

/**
 * The order of the tones in any sequence (pipeline stages, steps, chapters): warm and cool
 * alternate so neighbours never look alike — Lemon, Azure, Moss, Scarlet, then the brand.
 */
export const TONE_ORDER: readonly Tone[] = ["lemon", "azure", "moss", "scarlet", "brand"];

/** Tone of the n-th item in a sequence (wraps after the brand). */
export function toneAt(index: number): Tone {
  return TONE_ORDER[((index % TONE_ORDER.length) + TONE_ORDER.length) % TONE_ORDER.length];
}

/** Each task type has its own color: calls, meetings, emails, plain tasks. */
export const TASK_TONE: Record<TaskType, Tone> = {
  call: "lemon",
  meeting: "azure",
  email: "scarlet",
  todo: "moss",
};
