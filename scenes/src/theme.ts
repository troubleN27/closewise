import { loadFont } from "@remotion/google-fonts/Onest";

/** Onest, the product font (SPEC §10). */
export const { fontFamily } = loadFont("normal", {
  weights: ["400", "500", "700"],
  subsets: ["latin", "cyrillic"],
});

/** Palette of the product (SPEC §10): one dark theme, brand gradient, four extra tones. */
export const C = {
  bg: "#000000",
  surface: "#0b0c0d",
  surface2: "#121415",
  surface3: "#191c1d",
  line: "rgba(255,255,255,0.08)",
  fg: "#ffffff",
  muted: "#898989",
  mint: "#92fe9d",
  cyan: "#00c9ff",
  azure: "#3d8bff",
  lemon: "#f2ff5c",
  electric: "#5470ff",
  orange: "#ff9a4d",
  success: "#6ff0a0",
};

export const GRAD = {
  brand: "linear-gradient(100deg, #92fe9d, #00c9ff)",
  azure: "linear-gradient(100deg, #2f6bff, #00c9ff)",
  lemon: "linear-gradient(100deg, #fff27a, #c8ff4d)",
  electric: "linear-gradient(100deg, #5b7bff, #1f2fd0)",
  orange: "linear-gradient(100deg, #ffb36b, #ff7a2f)",
};

export type Tone = "brand" | "azure" | "lemon" | "electric" | "orange";

export const TONE_GLOW: Record<Tone, string> = {
  brand: "rgba(0,201,255,0.55)",
  azure: "rgba(61,139,255,0.55)",
  lemon: "rgba(242,255,92,0.4)",
  electric: "rgba(84,112,255,0.6)",
  orange: "rgba(255,154,77,0.5)",
};

/** Text on a gradient fill. */
export const ON_FILL: Record<Tone, string> = {
  brand: "#000",
  azure: "#000",
  lemon: "#000",
  electric: "#fff",
  orange: "#000",
};
