import type { TaskType } from "@/lib/crm-constants";

/**
 * Extra "Neon" colors (SPEC §10) next to the brand gradient: ultraviolet, lime and fuchsia,
 * plus the brand teal. Class strings are written out in full so Tailwind can find them.
 */
export type NeonTone = "violet" | "lime" | "pink" | "teal";

const ROTATION: readonly NeonTone[] = ["violet", "lime", "pink"];

/** Text color of a tone. */
export const TONE_TEXT: Record<NeonTone, string> = {
  violet: "text-neon-violet",
  lime: "text-neon-lime",
  pink: "text-neon-pink",
  teal: "text-primary",
};

/** Tinted fill with a matching border and text, for chips, tags and icon tiles. */
export const TONE_SOFT: Record<NeonTone, string> = {
  violet: "border-neon-violet/30 bg-neon-violet/12 text-neon-violet",
  lime: "border-neon-lime/30 bg-neon-lime/10 text-neon-lime",
  pink: "border-neon-pink/30 bg-neon-pink/12 text-neon-pink",
  teal: "border-primary/30 bg-primary/10 text-primary",
};

/** Solid fill (black text on top), for avatars and stage stripes. */
export const TONE_SOLID: Record<NeonTone, string> = {
  violet: "bg-neon-violet text-black",
  lime: "bg-neon-lime text-black",
  pink: "bg-neon-pink text-black",
  teal: "bg-primary text-black",
};

/** Same text always gets the same tone (tags, people). */
export function toneOf(text: string): NeonTone {
  let hash = 0;
  for (const char of text) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return ROTATION[hash % ROTATION.length];
}

/** Tone of the n-th item in a sequence (stages, steps). */
export function toneAt(index: number): NeonTone {
  return (["lime", "violet", "pink", "teal"] as const)[((index % 4) + 4) % 4];
}

/** Each task type has its own color: calls, meetings, emails, plain tasks. */
export const TASK_TONE: Record<TaskType, NeonTone> = {
  call: "lime",
  meeting: "violet",
  email: "pink",
  todo: "teal",
};
