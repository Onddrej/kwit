import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Kwit",
  description: "Zdieľanie skupinových výdavkov",
};

export const viewport: Viewport = {
  themeColor: "#f4f8f6",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="sk" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}
