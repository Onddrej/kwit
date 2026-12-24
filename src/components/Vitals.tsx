"use client";

import { SpeedInsights } from "@vercel/speed-insights/next";
import { scrubUrl } from "@/lib/sentry";

/** Meranie rýchlosti na Verceli. Adresa sa pred odoslaním vyčistí, lebo /join/<token> dáva prístup do skupiny. */
export const Vitals = () => <SpeedInsights beforeSend={(e) => ({ ...e, url: scrubUrl(e.url) })} />;
