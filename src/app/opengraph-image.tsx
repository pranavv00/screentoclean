import { ImageResponse } from "next/og";

export const alt = "ScreenToClean: turn screenshots into polished product visuals, free and in your browser";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const chips = ["Backgrounds", "Browser frames", "Device mockups", "Annotate & redact", "Screen recording"];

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
          color: "white",
          background: "linear-gradient(135deg, #0f0c29 0%, #302b63 50%, #6746e8 100%)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 34, fontWeight: 700 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 14,
              background: "#6746e8",
              border: "3px solid rgba(255,255,255,.35)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div style={{ width: 24, height: 24, border: "4px solid white", borderRadius: 6, display: "flex" }} />
          </div>
          ScreenToClean
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ fontSize: 76, fontWeight: 700, letterSpacing: -3, lineHeight: 1.04, maxWidth: 980 }}>
            Make your screenshots look launch-ready.
          </div>
          <div style={{ fontSize: 32, color: "rgba(255,255,255,.8)" }}>
            Free. No account. Everything stays in your browser.
          </div>
        </div>
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
          {chips.map((chip) => (
            <div
              key={chip}
              style={{
                display: "flex",
                fontSize: 24,
                padding: "10px 20px",
                borderRadius: 999,
                background: "rgba(255,255,255,.12)",
                border: "1px solid rgba(255,255,255,.25)",
              }}
            >
              {chip}
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
