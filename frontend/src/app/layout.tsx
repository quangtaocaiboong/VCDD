import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VCDD — Phòng thí nghiệm ý tưởng SaaS",
  description: "Multi-agent due diligence cho ý tưởng và sản phẩm SaaS",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
