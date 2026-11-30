import { ImageResponse } from "next/og";

export const alt = "Closewise";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const STAGES = [
  { width: 300, deals: 3 },
  { width: 300, deals: 3 },
  { width: 300, deals: 2 },
  { width: 300, deals: 2 },
];

/**
 * Social preview for every page: the brand and a stylized pipeline board. It has no
 * localized text — the built-in font of `next/og` has no Cyrillic glyphs.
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
          background: "#ffffff",
          color: "#0f172a",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div
            style={{
              width: 88,
              height: 88,
              borderRadius: 22,
              background: "#7c3aed",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="56" height="56" viewBox="0 0 24 24" fill="none">
              <path d="M4 7.5 10 13l10-9" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M4 14.5 10 20l10-9" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div style={{ fontSize: 84, fontWeight: 700, letterSpacing: -3 }}>Closewise</div>
        </div>

        <div style={{ display: "flex", gap: 16 }}>
          {STAGES.map((stage, index) => (
            <div
              key={index}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 12,
                width: 200,
                padding: 14,
                borderRadius: 16,
                background: "#f1f5f9",
              }}
            >
              <div style={{ height: 12, width: 110, borderRadius: 6, background: "#cbd5e1" }} />
              {Array.from({ length: stage.deals }, (_, deal) => (
                <div
                  key={deal}
                  style={{ height: 52, borderRadius: 10, background: "#ffffff", border: "2px solid #e2e8f0" }}
                />
              ))}
            </div>
          ))}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 12,
              width: 200,
              padding: 14,
              borderRadius: 16,
              background: "#ecfdf5",
              border: "2px solid #a7f3d0",
            }}
          >
            <div style={{ height: 12, width: 80, borderRadius: 6, background: "#10b981" }} />
            <div style={{ height: 52, borderRadius: 10, background: "#ffffff", border: "2px solid #10b981" }} />
          </div>
        </div>
      </div>
    ),
    size,
  );
}
