import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "WebGIS Giám sát Biến động Lớp phủ Đất tỉnh Đồng Nai (2020 - 2025)",
  description:
    "Hệ thống WebGIS giám sát biến động lớp phủ đất tỉnh Đồng Nai giai đoạn 2020-2025 tích hợp Google Earth Engine, PostgreSQL/PostGIS, GeoServer và Next.js.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="antialiased bg-slate-50 text-slate-900 overflow-hidden">
        {children}
      </body>
    </html>
  );
}