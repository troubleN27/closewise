import type { TaskType } from "@/lib/crm-constants";

/**
 * Extra colors (SPEC §10) next to the brand gradient: Yellow, Blue, Red and Purple (stage order).
 * All flat and bright; only the brand is a gradient.
 * Class strings are written out in full so Tailwind can find them.
 */
export type Tone = "blue" | "yellow" | "red" | "purple" | "brand";

/** Tones for things that only need to differ from each other (tags, people). */
// Red is left out on purpose: next to the red "overdue" status it would read as an error.
const ROTATION: readonly Tone[] = ["blue", "yellow", "purple"];

/** Text color of a tone. */
export const TONE_TEXT: Record<Tone, string> = {
  blue: "text-tone-blue",
  yellow: "text-tone-yellow",
  red: "text-tone-red",
  purple: "text-tone-purple",
  brand: "text-primary",
};

/** Chip look: flat text on a tinted fill inside a hairline of the same color (tags, roles, labels). */
export const TONE_CHIP: Record<Tone, string> = {
  blue: "tone-chip-blue",
  yellow: "tone-chip-yellow",
  red: "tone-chip-red",
  purple: "tone-chip-purple",
  brand: "tone-chip-brand",
};

/** Flat fill with black text on top (avatars, stage lines, icon tiles); the brand keeps its gradient. */
export const TONE_FILL: Record<Tone, string> = {
  blue: "tone-fill-blue text-black",
  yellow: "tone-fill-yellow text-black",
  red: "tone-fill-red text-black",
  purple: "tone-fill-purple text-black",
  brand: "brand-fill text-black",
};

/** Chart column fill, as an inline `background` value (flat; only the brand is a gradient). */
export const TONE_COLUMN: Record<Tone, string> = {
  blue: "#0a84ff",
  yellow: "#ffd60a",
  red: "#ff3b30",
  purple: "#bf5af2",
  brand: "linear-gradient(180deg, #92fe9d, #00c9ff)",
};

/** Same text always gets the same tone (tags, people). */
export function toneOf(text: string): Tone {
  let hash = 0;
  for (const char of text) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return ROTATION[hash % ROTATION.length];
}

/**
 * The order of the tones in any sequence (pipeline stages, steps, chapters), chosen so that
 * neighbours never look alike — Yellow, Blue, Red, Purple, then the brand.
 */
export const TONE_ORDER: readonly Tone[] = ["yellow", "blue", "red", "purple", "brand"];

/** Tone of the n-th item in a sequence (wraps after the brand). */
export function toneAt(index: number): Tone {
  return TONE_ORDER[((index % TONE_ORDER.length) + TONE_ORDER.length) % TONE_ORDER.length];
}

/** Each task type has its own color: calls, meetings, emails, plain tasks. */
export const TASK_TONE: Record<TaskType, Tone> = {
  call: "yellow",
  meeting: "blue",
  email: "red",
  todo: "purple",
};
