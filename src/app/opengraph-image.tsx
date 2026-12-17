import { ImageResponse } from "next/og";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background:
            "radial-gradient(circle at 50% 25%, #163b64 0%, #09172d 52%, #030814 100%)",
          color: "#ffffff",
          position: "relative",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            width: 92,
            height: 92,
            borderRadius: 9999,
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(255, 216, 107, 0.14)",
            border: "1px solid rgba(255, 216, 107, 0.45)",
            marginBottom: 24,
          }}
        >
          <svg width="48" height="48" viewBox="0 0 64 64">
            <path
              d="M32 6 L37 25 L56 30 L37 35 L32 54 L27 35 L8 30 L27 25 Z"
              fill="#ffd86b"
            />
          </svg>
        </div>
        <div
          style={{
            fontSize: 72,
            fontWeight: 600,
            letterSpacing: "0.04em",
            marginBottom: 14,
          }}
        >
          Christmas Countdown
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
