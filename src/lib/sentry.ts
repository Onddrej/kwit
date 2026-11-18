/** Spoločné nastavenie Sentry pre prehliadač aj server. DSN nie je tajné (je to len adresa, kam sa hlásia chyby). */
export const SENTRY_DSN = "https://971c8ea014e513a51258f10ecc1c67e3@o4512444073705472.ingest.de.sentry.io/4512444125675600";

/** Hlásime len z produkčného buildu, nech vývoj nezahlcuje prehľad chýb. */
export const SENTRY_ENABLED = process.env.NODE_ENV === "production";

/** Prostredie na Verceli (production / preview); mimo Vercelu „local“. */
export const SENTRY_ENV = process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.VERCEL_ENV ?? "local";

/**
 * Odstráni z adresy všetko, čo je tajné: token pozvánky v /join/<token> a celý query string a hash
 * (po prihlásení e-mailom v nich bývajú prihlasovacie tokeny).
 */
export const scrubUrl = (url: string) => url.replace(/[?#].*$/, "").replace(/\/join\/[^/]+/, "/join/[token]");
