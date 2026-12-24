import type { getClient } from "@sentry/nextjs";

/** Spoločné nastavenie Sentry pre prehliadač aj server. DSN nie je tajné (je to len adresa, kam sa hlásia chyby). */
export const SENTRY_DSN = "https://971c8ea014e513a51258f10ecc1c67e3@o4512444073705472.ingest.de.sentry.io/4512444125675600";

/** Hlásime len z produkčného buildu, nech vývoj nezahlcuje prehľad chýb. */
export const SENTRY_ENABLED = process.env.NODE_ENV === "production";

/** Prostredie na Verceli (production / preview); mimo Vercelu „local“. */
export const SENTRY_ENV = process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.VERCEL_ENV ?? "local";

/** Prístupové údaje v ľubovoľnom texte: token skupiny (64 hex znakov, aj neúplný za /join/) a prihlasovacie tokeny z adresy. */
const scrubText = (s: string) =>
  s
    .replace(/\/join\/[0-9a-fA-F]{8,}/g, "/join/[token]")
    .replace(/[0-9a-fA-F]{64,}/g, "[token]")
    .replace(/((?:^|[?#&])(?:access_token|refresh_token|provider_token|token_hash|token|code)=)[^&#\s"']+/gi, "$1[skryté]");

/**
 * Vyčistí všetky texty v udalosti pre Sentry (chyba, záznam výkonu, stopa krokov). Prechádza celý objekt, lebo
 * adresa stránky býva na veľa miestach (request, contexts, atribúty meraní) a pribúdajú s verziami knižnice.
 */
export function scrub<T>(v: T): T {
  if (typeof v === "string") return scrubText(v) as T;
  if (Array.isArray(v)) return v.map(scrub) as T;
  if (v === null || typeof v !== "object" || Object.getPrototypeOf(v) !== Object.prototype) return v;
  // sdkProcessingMetadata sú vnútorné objekty knižnice, na server neodchádzajú
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "sdkProcessingMetadata" ? x : scrub(x)])) as T;
}

/** Názov stránky ide aj v hlavičke merania (obálka a hlavička baggage), kam beforeSendSpan nedočiahne. */
const scrubTraceName = {
  name: "KwitScrubTraceName",
  setup: (client: NonNullable<ReturnType<typeof getClient>>) => {
    client.on("createDsc", (dsc) => {
      if (dsc.transaction) dsc.transaction = scrub(dsc.transaction);
    });
  },
};

/** Čistenie všetkého, čo Sentry odosiela; rovnaké v prehliadači aj na serveri. Merania výkonu idú cez beforeSendSpan. */
export const SENTRY_SCRUB = { beforeSend: scrub, beforeSendSpan: scrub, beforeBreadcrumb: scrub, integrations: [scrubTraceName] };

/**
 * Odstráni z adresy všetko, čo je tajné: token pozvánky v /join/<token> a celý query string a hash
 * (po prihlásení e-mailom v nich bývajú prihlasovacie tokeny).
 */
export const scrubUrl = (url: string) => url.replace(/[?#].*$/, "").replace(/\/join\/[^/]+/, "/join/[token]");
