import type { TaskType } from "@/lib/crm-constants";

/**
 * Extra colors (SPEC §10) next to the brand gradient: Azure, Lemon, Electric and Orange.
 * Flat colors are for text and small icons; gradients are for fills, lines and chip borders.
 * Class strings are written out in full so Tailwind can find them.
 */
export type Tone = "azure" | "lemon" | "electric" | "orange";

/** Tones for things that only need to differ from each other (tags, people). */
const ROTATION: readonly Tone[] = ["azure", "lemon", "electric"];

/** Text color of a tone. */
export const TONE_TEXT: Record<Tone, string> = {
  azure: "text-tone-azure",
  lemon: "text-tone-lemon",
  electric: "text-tone-electric",
  orange: "text-tone-orange",
};

/** Chip look: flat text on a tinted fill inside a gradient hairline (tags, roles, labels). */
export const TONE_CHIP: Record<Tone, string> = {
  azure: "tone-chip-azure",
  lemon: "tone-chip-lemon",
  electric: "tone-chip-electric",
  orange: "tone-chip-orange",
};

/** Gradient fill with black text on top (avatars, stage lines, icon tiles). */
export const TONE_FILL: Record<Tone, string> = {
  azure: "tone-fill-azure text-black",
  lemon: "tone-fill-lemon text-black",
  electric: "tone-fill-electric text-white",
  orange: "tone-fill-orange text-black",
};

/** Vertical gradient for chart columns, as an inline `background` value. */
export const TONE_COLUMN: Record<Tone, string> = {
  azure: "linear-gradient(180deg, #2f6bff, #00c9ff)",
  lemon: "linear-gradient(180deg, #fff27a, #c8ff4d)",
  electric: "linear-gradient(180deg, #5b7bff, #1f2fd0)",
  orange: "linear-gradient(180deg, #ffb36b, #ff7a2f)",
};

/** Same text always gets the same tone (tags, people). */
export function toneOf(text: string): Tone {
  let hash = 0;
  for (const char of text) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return ROTATION[hash % ROTATION.length];
}

/** Tone of the n-th item in a sequence (pipeline stages, steps): Lemon, Azure, Electric, Orange. */
export function toneAt(index: number): Tone {
  return (["lemon", "azure", "electric", "orange"] as const)[((index % 4) + 4) % 4];
}

/** Each task type has its own color: calls, meetings, emails, plain tasks. */
export const TASK_TONE: Record<TaskType, Tone> = {
  call: "lemon",
  meeting: "azure",
  email: "electric",
  todo: "orange",
};
