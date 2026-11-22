import { ImageResponse } from "next/og";

export const alt = "Twogether — Distance means nothing when you play together";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          background: "linear-gradient(135deg, #ffe1ec 0%, #f3e8ff 55%, #ffe9d9 100%)",
          fontFamily: "Georgia, serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 40, color: "#b04a86", fontWeight: 700 }}>
          <div style={{ width: 72, height: 72, borderRadius: 22, background: "linear-gradient(135deg,#f08fb8,#a78bfa)", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontSize: 44 }}>♥</div>
          Twogether
        </div>
        <div style={{ marginTop: 40, fontSize: 76, lineHeight: 1.05, color: "#4a2c5f", fontWeight: 700, maxWidth: 960 }}>Distance means nothing when you play together.</div>
        <div style={{ marginTop: 28, fontSize: 32, color: "#7a5a8a" }}>Free online games for couples · real-time & across time zones</div>
      </div>
    ),
    size,
  );
}
