/** Vlastné poradie skupín: čisté funkcie. Ukladanie a synchronizácia s účtom sú v `groupOrderStore.ts`. */

/** Uložené poradie v zariadení. */
export interface OrderState {
  /** Id skupín v poradí. Môžu tu byť aj skupiny z iných zariadení účtu, ktoré toto zariadenie nemá. */
  ids: string[];
  /** Zmena, ktorá ešte nie je uložená v účte. */
  dirty: boolean;
  /** Účet, s ktorým sa poradie naposledy zosynchronizovalo. */
  user: string | null;
}

export const ORDER_LIMIT = 500;

/** Načíta uloženú hodnotu. Prvá verzia ukladala len pole id. */
export function parseOrder(raw: string | null): OrderState {
  const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  try {
    const v = JSON.parse(raw ?? "null") as Partial<OrderState> | unknown[] | null;
    if (v && !Array.isArray(v)) return { ids: strings(v.ids), dirty: v.dirty === true, user: typeof v.user === "string" ? v.user : null };
    return { ids: strings(v), dirty: false, user: null };
  } catch {
    return { ids: [], dirty: false, user: null };
  }
}

/**
 * Stav po načítaní poradia z účtu. Poradie z účtu má prednosť; ak v ňom ešte žiadne nie je,
 * použije sa to z tohto zariadenia a treba ho do účtu odoslať.
 */
export function afterPull(state: OrderState, user: string, server: string[] | null): OrderState {
  return server ? { ids: server, dirty: false, user } : { ids: state.ids, dirty: state.ids.length > 0, user };
}

/** Zoradí skupiny podľa uloženého poradia; tie, ktoré v ňom ešte nie sú (nové), idú na koniec v pôvodnom poradí. */
export function sortGroups<T extends { id: string }>(groups: T[], order: string[]): T[] {
  const pos = new Map(order.map((id, i) => [id, i]));
  return [...groups].sort((a, b) => (pos.get(a.id) ?? order.length) - (pos.get(b.id) ?? order.length));
}

/**
 * Presunie skupinu na miesto inej viditeľnej skupiny. `visible` sú id, ktoré používateľ vidí, v aktuálnom poradí.
 * Ostatné v `order` (archív, skupiny len v inom zariadení účtu) ostanú na svojich miestach.
 */
export function moveGroup(order: string[], visible: string[], from: number, to: number): string[] {
  const next = [...visible];
  next.splice(to, 0, ...next.splice(from, 1));
  const shown = new Set(visible);
  const known = new Set(order);
  let i = 0;
  return [...order, ...visible.filter((id) => !known.has(id))].map((id) => (shown.has(id) ? next[i++] : id));
}
