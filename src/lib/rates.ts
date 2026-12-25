import { fmtDate } from "./format";
import { S } from "./i18n";

const RATES_KEY = "kwit:rates";
const TIMEOUT = 8000;

/** Zdroj kurzov. Bezplatné API vyžaduje v appke odkaz na túto stránku. */
export const RATES_SOURCE_URL = "https://www.exchangerate-api.com";

/** Čo práve vieme o kurze v poli: "" = nič (napr. ručne zadaný alebo z výberu hotovosti). */
export type RateStatus = "" | "loading" | "live" | "cached" | "failed";

/** Aktuálny kurz meny `from` voči `to` (open.er-api.com), s lokálnou zálohou pre prípad bez internetu alebo pomalej siete. */
export async function fetchRate(from: string, to: string): Promise<{ rate: number; cached: boolean } | null> {
  const key = `${from}>${to}`;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT);
  try {
    const r = await fetch(`https://open.er-api.com/v6/latest/${from}`, { signal: abort.signal });
    const j = (await r.json()) as { rates?: Record<string, number> };
    const rate = j.rates?.[to];
    if (!rate) throw new Error("bez kurzu");
    try {
      const all = JSON.parse(localStorage.getItem(RATES_KEY) ?? "{}");
      localStorage.setItem(RATES_KEY, JSON.stringify({ ...all, [key]: rate }));
    } catch { /* bez úložiska sa kurz len nezapamätá */ }
    return { rate, cached: false };
  } catch {
    try {
      const cached = JSON.parse(localStorage.getItem(RATES_KEY) ?? "{}")[key];
      return cached ? { rate: cached, cached: true } : null;
    } catch {
      return null;
    }
  } finally {
    clearTimeout(timer);
  }
}

/** Vysvetlenie pod poľom kurzu. API dáva len dnešný kurz, preto pri inom dátume výdavku na to upozorní. */
export function rateNote(status: RateStatus, date: string, today: string): string {
  switch (status) {
    case "loading": return S.rate.loading;
    case "failed": return S.rate.failed;
    case "cached": return S.rate.cached;
    case "live": return date === today ? S.rate.live : S.rate.liveOther(fmtDate(date));
    default: return "";
  }
}
