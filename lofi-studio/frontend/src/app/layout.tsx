import type { Metadata } from "next";
import "./globals.css";
import { Shell } from "@/components/shell/Shell";

export const metadata: Metadata = {
  title: "HUYENIT · Chill Lofi Video Studio",
  description: "Tạo video lofi / study / sleep / rain dài từ ảnh AI và nhạc của bạn, render bằng FFmpeg.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body className="font-sans antialiased"><Shell>{children}</Shell></body>
    </html>
  );
}
