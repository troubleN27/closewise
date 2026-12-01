import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { C, GRAD, ON_FILL, TONE_GLOW, fontFamily, type Tone } from "./theme";
import type { Locale } from "./texts";

/** Black canvas with the brand haze, an accent glow and a faint grid fading out. */
export const Backdrop: React.FC<{ accent?: Tone; children: React.ReactNode }> = ({ accent = "brand", children }) => (
  <AbsoluteFill style={{ background: C.bg, fontFamily, color: C.fg, overflow: "hidden" }}>
    <AbsoluteFill
      style={{
        background: `radial-gradient(45% 60% at 78% 0%, rgba(0,201,255,0.32), transparent 72%),
          radial-gradient(35% 55% at 18% 0%, rgba(146,254,157,0.2), transparent 70%),
          radial-gradient(40% 50% at 70% 100%, ${TONE_GLOW[accent].replace(/[\d.]+\)$/, "0.22)")}, transparent 72%)`,
      }}
    />
    <AbsoluteFill
      style={{
        backgroundImage:
          "linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)",
        backgroundSize: "64px 64px",
        maskImage: "radial-gradient(70% 70% at 50% 30%, black, transparent)",
      }}
    />
    {children}
  </AbsoluteFill>
);

type Crop = { x: number; y: number; w: number; h: number };

/**
 * A window showing part of a real app capture. `crop` is in CSS pixels of the 1440×900 capture
 * (taken at 2x), so the picture stays sharp when scaled up.
 */
export const AppWindow: React.FC<{
  locale: Locale;
  capture: string;
  crop: Crop;
  x: number;
  y: number;
  width: number;
  transform?: string;
  children?: React.ReactNode;
}> = ({ locale, capture, crop, x, y, width, transform, children }) => {
  const scale = width / crop.w;
  const height = crop.h * scale;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width,
        height: height + 34,
        borderRadius: 22,
        background: C.surface,
        border: "1px solid rgba(255,255,255,0.1)",
        boxShadow: "0 60px 120px -40px rgba(0,0,0,0.95), 0 0 0 1px rgba(255,255,255,0.03)",
        overflow: "hidden",
        transform,
        transformOrigin: "50% 0%",
      }}
    >
      <div style={{ height: 34, display: "flex", alignItems: "center", gap: 7, paddingLeft: 16 }}>
        {[0, 1, 2].map((i) => (
          <span key={i} style={{ width: 9, height: 9, borderRadius: 9, background: "rgba(255,255,255,0.16)" }} />
        ))}
      </div>
      <div style={{ position: "relative", width, height, overflow: "hidden" }}>
        <Img
          src={staticFile(`captures/${locale}-${capture}.png`)}
          style={{ position: "absolute", left: -crop.x * scale, top: -crop.y * scale, width: 1440 * scale, height: 900 * scale }}
        />
        {children}
      </div>
    </div>
  );
};

/** A floating card in the product's style, lifted above the window. */
export const Float: React.FC<{
  x: number;
  y: number;
  width?: number;
  tone?: Tone;
  rotate?: number;
  style?: React.CSSProperties;
  children: React.ReactNode;
}> = ({ x, y, width, tone = "brand", rotate = 0, style, children }) => (
  <div
    style={{
      position: "absolute",
      left: x,
      top: y,
      width,
      padding: 22,
      borderRadius: 20,
      background: `linear-gradient(${C.surface3}, ${C.surface3}) padding-box, ${GRAD[tone]} border-box`,
      border: "1.5px solid transparent",
      boxShadow: `0 40px 80px -30px rgba(0,0,0,0.95), 0 0 60px -20px ${TONE_GLOW[tone]}`,
      transform: `rotate(${rotate}deg)`,
      ...style,
    }}
  >
    {children}
  </div>
);

/** Tinted chip with a gradient hairline (tags, roles, statuses). */
export const Chip: React.FC<{ tone: Tone; children: React.ReactNode; size?: number }> = ({ tone, children, size = 15 }) => (
  <span
    style={{
      display: "inline-flex",
      alignItems: "center",
      height: size * 1.9,
      padding: `0 ${size * 0.8}px`,
      borderRadius: 999,
      fontSize: size,
      fontWeight: 500,
      color: tone === "electric" ? "#aebcff" : tone === "brand" ? C.cyan : (C as Record<string, string>)[tone],
      background: `linear-gradient(rgba(25,28,29,0.92), rgba(25,28,29,0.92)) padding-box, ${GRAD[tone]} border-box`,
      border: "1.5px solid transparent",
      whiteSpace: "nowrap",
    }}
  >
    {children}
  </span>
);

/** Solid gradient pill with dark text (stage labels, stamps). */
export const Pill: React.FC<{ tone: Tone; children: React.ReactNode; size?: number; style?: React.CSSProperties }> = ({
  tone,
  children,
  size = 16,
  style,
}) => (
  <span
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 8,
      height: size * 2.1,
      padding: `0 ${size}px`,
      borderRadius: 999,
      fontSize: size,
      fontWeight: 700,
      color: ON_FILL[tone],
      backgroundImage: GRAD[tone],
      boxShadow: `0 10px 30px -12px ${TONE_GLOW[tone]}`,
      whiteSpace: "nowrap",
      ...style,
    }}
  >
    {children}
  </span>
);

/** Round avatar with gradient fill. */
export const Avatar: React.FC<{ tone: Tone; initials: string; size?: number }> = ({ tone, initials, size = 40 }) => (
  <span
    style={{
      width: size,
      height: size,
      borderRadius: size,
      display: "grid",
      placeItems: "center",
      backgroundImage: GRAD[tone],
      color: ON_FILL[tone],
      fontWeight: 700,
      fontSize: size * 0.36,
      flex: "none",
    }}
  >
    {initials}
  </span>
);

/** macOS-like pointer; `grab` draws a closed hand ring for drag moments. */
export const Cursor: React.FC<{ x: number; y: number; click?: boolean }> = ({ x, y, click }) => (
  <div style={{ position: "absolute", left: x, top: y, width: 44, height: 44 }}>
    {click ? (
      <span
        style={{
          position: "absolute",
          left: -22,
          top: -22,
          width: 44,
          height: 44,
          borderRadius: 44,
          border: "2px solid rgba(255,255,255,0.7)",
          boxShadow: "0 0 24px rgba(0,201,255,0.6)",
        }}
      />
    ) : null}
    <svg width="34" height="40" viewBox="0 0 34 40" style={{ filter: "drop-shadow(0 6px 10px rgba(0,0,0,0.7))" }}>
      <path d="M3 2 L3 32 L11 25 L16.5 37 L22 34.5 L16.5 23 L27 23 Z" fill="#fff" stroke="#000" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  </div>
);

/** Round check tick in a gradient circle. */
export const Tick: React.FC<{ tone?: Tone; size?: number }> = ({ tone = "brand", size = 30 }) => (
  <span
    style={{ width: size, height: size, borderRadius: size, display: "grid", placeItems: "center", backgroundImage: GRAD[tone], flex: "none" }}
  >
    <svg width={size * 0.55} height={size * 0.55} viewBox="0 0 24 24" fill="none">
      <path d="m5 12.5 4.5 4.5L19 7" stroke={ON_FILL[tone]} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </span>
);

export const Muted: React.FC<{ children: React.ReactNode; size?: number; style?: React.CSSProperties }> = ({ children, size = 15, style }) => (
  <span style={{ color: C.muted, fontSize: size, ...style }}>{children}</span>
);
