import { ImageResponse } from "next/og";

export const alt = "Closewise";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Stage columns of the stylised chart; the tallest is lit like on the dashboard. */
const COLUMNS = [0.42, 0.66, 0.56, 1, 0.74];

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
          <div
            style={{
              width: 92,
              height: 92,
              borderRadius: 24,
              backgroundImage: "linear-gradient(100deg, #92fe9d, #00c9ff)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none">
              <path d="M18.4 8.1A7.6 7.6 0 1 0 19.6 12" stroke="#000000" strokeWidth="2.4" strokeLinecap="round" />
              <path d="m9 11.6 2.7 2.7L20.5 5.6" stroke="#000000" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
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
                backgroundImage: index === 3 ? "linear-gradient(180deg, #92fe9d, #00c9ff)" : "linear-gradient(180deg, #1e8a80, #0f3433)",
                boxShadow: index === 3 ? "0 0 60px rgba(0,201,255,0.55)" : "none",
              }}
            />
          ))}
        </div>
      </div>
    ),
    size,
  );
}
