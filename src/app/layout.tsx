import type { Metadata, Viewport } from "next";
import { DM_Sans, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import "@/components/motion.css";
import { Suspense } from "react";
import { AppNav } from "@/components/AppNav";
import { AppOnly } from "@/components/AppOnly";
import { AskSheet } from "@/components/AskSheet";
import { DemoBar } from "@/components/DemoBar";
import { LangGate } from "@/components/LangGate";
import { SyncProvider } from "@/components/SyncProvider";
import { Vitals } from "@/components/Vitals";
import { LANG_SCRIPT } from "@/lib/i18n/script";

const dm = DM_Sans({ subsets: ["latin", "latin-ext"], variable: "--font-dm" });
const head = Plus_Jakarta_Sans({ subsets: ["latin", "latin-ext"], variable: "--font-head", weight: ["600", "700", "800"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://kwit-split.vercel.app"),
  title: "Kwit",
  openGraph: { title: "Kwit", description: "Zdieľanie skupinových výdavkov", siteName: "Kwit", locale: "sk_SK", type: "website" },
  description: "Zdieľanie skupinových výdavkov",
  appleWebApp: { capable: true, title: "Kwit", statusBarStyle: "default" },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/favicon-32.png", sizes: "32x32", type: "image/png" }], shortcut: "/favicon.ico", apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#f4f6f1",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="sk" className={`${dm.variable} ${head.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LANG_SCRIPT }} />
      </head>
      <body>
        <LangGate>
          <Suspense fallback={null}>
            <AppOnly>
              <SyncProvider />
              <DemoBar />
            </AppOnly>
          </Suspense>
          {children}
          {/* pri adrese s neznámym id (napr. /groups/[id]) sa lišta doplní až v prehliadači */}
          <Suspense fallback={null}>
            <AppNav />
          </Suspense>
          <AskSheet />
          <Vitals />
        </LangGate>
      </body>
    </html>
  );
}
