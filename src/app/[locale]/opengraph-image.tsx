import { ImageResponse } from "next/og";

export const alt = "Closewise";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Stage columns of the stylised chart; the tallest is lit like on the dashboard. */
const COLUMNS = [0.36, 0.52, 0.68, 0.84, 1];

/** Stage tones in their order: Lemon, Azure, Moss, Scarlet, then the brand-lit leader (SPEC §10). */
const COLUMN_FILLS = [
  "linear-gradient(180deg, #fff27a, #c8ff4d)",
  "linear-gradient(180deg, #2f6bff, #00c9ff)",
  "linear-gradient(180deg, #68b014, #3a730a)",
  "linear-gradient(180deg, #ff6a5c, #f0261b)",
  "linear-gradient(180deg, #92fe9d, #00c9ff)",
]

/**
 * Social preview for every page: the brand on the black canvas with the teal haze and a
 * stylised stage chart. No localized text — the built-in font of `next/og` has no Cyrillic.
 */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "#000000",
          backgroundImage:
            "radial-gradient(48% 70% at 72% 0%, rgba(0,201,255,0.38) 0%, rgba(0,201,255,0.08) 50%, transparent 78%), radial-gradient(40% 60% at 22% 0%, rgba(146,254,157,0.24) 0%, transparent 70%)",
          color: "#ffffff",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 26 }}>
          {/* The "Steps" mark (see components/brand/logo.tsx). */}
          <svg width="96" height="96" viewBox="0 0 48 48">
            <defs>
              <linearGradient id="l" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#fff27a" />
                <stop offset="1" stopColor="#c8ff4d" />
              </linearGradient>
              <linearGradient id="a" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#2f6bff" />
                <stop offset="1" stopColor="#00c9ff" />
              </linearGradient>
              <linearGradient id="e" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#68b014" />
                <stop offset="1" stopColor="#3a730a" />
              </linearGradient>
              <linearGradient id="b" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#92fe9d" />
                <stop offset="1" stopColor="#00c9ff" />
              </linearGradient>
            </defs>
            <rect x="4" y="30" width="8" height="12" rx="2.6" fill="url(#l)" />
            <rect x="14.5" y="22" width="8" height="20" rx="2.6" fill="url(#a)" />
            <rect x="25" y="26" width="8" height="16" rx="2.6" fill="url(#e)" />
            <path d="M28 14 L33.5 19.5 L44 7" fill="none" stroke="url(#b)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div style={{ fontSize: 88, fontWeight: 700, letterSpacing: -4 }}>Closewise</div>
        </div>

        <div style={{ display: "flex", alignItems: "flex-end", gap: 28, height: 260 }}>
          {COLUMNS.map((height, index) => (
            <div
              key={index}
              style={{
                width: 180,
                height: Math.round(260 * height),
                borderRadius: "22px 22px 8px 8px",
                backgroundImage: COLUMN_FILLS[index],
                boxShadow: index === 4 ? "0 0 60px rgba(0,201,255,0.55)" : "none",
              }}
            />
          ))}
        </div>
      </div>
    ),
    size,
  );
}
