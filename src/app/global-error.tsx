"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect, useLayoutEffect } from "react";
import { lang, S } from "@/lib/i18n";

/** Posledná záchrana, keď spadne celá appka: chybu nahlási a ponúkne skúsiť to znova. Má vlastné <html>, lebo nahrádza koreňový layout. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  // koreňový layout, ktorý texty inak ukáže až po výbere jazyka, tu už nie je
  useLayoutEffect(() => document.documentElement.removeAttribute("data-wait"), []);

  return (
    <html lang={lang} suppressHydrationWarning>
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeItems: "center", background: "#f4f6f1", color: "#1c2420", fontFamily: "system-ui, sans-serif" }}>
        <title>Kwit</title>
        <main style={{ padding: 24, textAlign: "center", maxWidth: 360 }}>
          <h1 style={{ fontSize: 22, margin: "0 0 8px" }}>{S.crash.title}</h1>
          <p style={{ margin: "0 0 20px", opacity: 0.75 }}>{S.crash.text}</p>
          <button type="button" onClick={() => retry()} style={{ font: "inherit", fontWeight: 700, padding: "12px 20px", borderRadius: 14, border: 0, background: "#1c2420", color: "#fff" }}>
            {S.retry}
          </button>
        </main>
      </body>
    </html>
  );
}
