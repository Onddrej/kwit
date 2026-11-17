"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

/** Posledná záchrana, keď spadne celá appka: chybu nahlási a ponúkne skúsiť to znova. Má vlastné <html>, lebo nahrádza koreňový layout. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="sk">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeItems: "center", background: "#f4f6f1", color: "#1c2420", fontFamily: "system-ui, sans-serif" }}>
        <title>Kwit</title>
        <main style={{ padding: 24, textAlign: "center", maxWidth: 360 }}>
          <h1 style={{ fontSize: 22, margin: "0 0 8px" }}>Niečo sa pokazilo</h1>
          <p style={{ margin: "0 0 20px", opacity: 0.75 }}>Chybu sme zaznamenali. Tvoje údaje ostali uložené v zariadení.</p>
          <button type="button" onClick={() => retry()} style={{ font: "inherit", fontWeight: 700, padding: "12px 20px", borderRadius: 14, border: 0, background: "#1c2420", color: "#fff" }}>
            Skúsiť znova
          </button>
        </main>
      </body>
    </html>
  );
}
