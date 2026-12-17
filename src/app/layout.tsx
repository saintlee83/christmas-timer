import type { Metadata, Viewport } from "next";
import "./globals.css";

function resolveMetadataBase(): URL {
  const prodUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (prodUrl) {
    return new URL(`https://${prodUrl}`);
  }
  const previewUrl = process.env.VERCEL_URL;
  if (previewUrl) {
    return new URL(`https://${previewUrl}`);
  }
  return new URL("http://localhost:3000");
}

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: "크리스마스 카운트다운",
  description: "눈 내리는 숲에서 크리스마스까지 남은 시간을 확인하세요.",
  openGraph: { type: "website", locale: "ko_KR" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#040b18",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="h-full overflow-hidden bg-[#040b18] font-sans text-white selection:bg-amber-300/30 selection:text-amber-100">
        {children}
      </body>
    </html>
  );
}
