import { ImageResponse } from "next/og";

export const alt = "Kwit, zdieľanie skupinových výdavkov";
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
          alignItems: "center",
          justifyContent: "center",
          gap: 56,
          background: "linear-gradient(135deg, #126b4d, #1b8f67)",
          color: "#ffffff",
        }}
      >
        <svg width="300" height="300" viewBox="0 0 512 512">
          <path d="M312.75 122.56 A145 145 0 0 0 199.25 389.44 Z" fill="#ffffff" transform="translate(-11 -4.7)" />
          <path d="M312.75 122.56 A145 145 0 0 1 199.25 389.44 Z" fill="#ffffff" transform="translate(11 4.7)" />
        </svg>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ fontSize: 190, fontWeight: 800, letterSpacing: -10, lineHeight: 1 }}>kwit</div>
          <div style={{ fontSize: 40, opacity: 0.9 }}>Zdieľanie skupinových výdavkov</div>
        </div>
      </div>
    ),
    size,
  );
}
