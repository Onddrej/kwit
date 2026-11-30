import type { Cents, Group, Payer, Transaction } from "./types";

/** Meny, v ktorých sa dá zadať suma alebo vybrať hotovosť (okrem základnej meny skupiny). */
export const CURRENCIES = ["EUR", "MAD", "USD", "GBP", "CZK", "PLN", "HUF", "CHF", "TRY", "EGP", "AED", "JPY", "THB"];

export const isWithdrawal = (t: Pick<Transaction, "type">) => t.type === "withdrawal";

/** Cudzie meny, ktoré skupina používa (výdavky v inej mene alebo výbery), od naposledy použitej. */
export function foreignCurrencies(group: Pick<Group, "currency">, txs: Transaction[]): string[] {
  const seen = new Map<string, string>();
  for (const t of txs) {
    const c = t.originalCurrency;
    if (!c || c === group.currency) continue;
    const at = t.date + t.createdAt;
    if ((seen.get(c) ?? "") < at) seen.set(c, at);
  }
  return [...seen.entries()].sort((a, b) => b[1].localeCompare(a[1])).map(([c]) => c);
}

/** Hotovosť sa v skupine ukazuje, až keď sa v nej začne používať iná mena než základná. */
export const usesCash = (group: Pick<Group, "currency">, txs: Transaction[]) => foreignCurrencies(group, txs).length > 0;

/** Koľko cudzej meny zaplatil platiteľ v transakcii (v centoch). */
function foreignPaid(t: Transaction, p: Payer): Cents {
  if (p.orig) return p.orig;
  if (t.payers.length === 1) return t.originalAmount ?? 0;
  return t.exchangeRate ? Math.round(p.amount / t.exchangeRate) : 0;
}

/** Jeden výber hotovosti a koľko z neho ešte zostáva. */
export interface Pocket {
  tx: Transaction;
  /** Hotovosť v ruke (v centoch cudzej meny). */
  cash: Cents;
  fee: Cents;
  /** Koľko odišlo z účtu (v centoch meny skupiny). */
  base: Cents;
  rate: number;
  left: Cents;
}

/** Hotovosť jedného člena v jednej mene. */
export interface Wallet {
  memberId: string;
  currency: string;
  /** Výbery od najstaršieho. */
  pockets: Pocket[];
  cash: Cents;
  base: Cents;
  spent: Cents;
  /** Zostatok hotovosti; záporný = minulo sa viac, než sa vybralo (chýba zapísaný výber). */
  left: Cents;
}

const byTime = (a: Transaction, b: Transaction) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);

/**
 * Hotovosť člena v mene: výbery mínus výdavky zaplatené z jeho hotovosti. Míňa sa od najstaršieho výberu.
 * `exclude` je id výdavku, ktorý sa práve upravuje (jeho suma sa do minutého nezapočíta).
 */
export function wallet(txs: Transaction[], memberId: string, currency: string, exclude?: string): Wallet {
  const wds = txs.filter((t) => isWithdrawal(t) && t.originalCurrency === currency && t.payers[0]?.memberId === memberId).sort(byTime);
  let spent = 0;
  for (const t of txs) {
    if (t.type !== "expense" || t.id === exclude || t.originalCurrency !== currency) continue;
    for (const p of t.payers) if (p.memberId === memberId && p.cash) spent += foreignPaid(t, p);
  }
  let rest = spent;
  const pockets = wds.map((t) => {
    const cash = t.originalAmount ?? 0;
    const used = Math.min(rest, cash);
    rest -= used;
    return { tx: t, cash, fee: t.payers[0]?.fee ?? 0, base: t.amount, rate: cash ? t.amount / cash : t.exchangeRate ?? 0, left: cash - used };
  });
  const cash = pockets.reduce((a, p) => a + p.cash, 0);
  return { memberId, currency, pockets, cash, base: pockets.reduce((a, p) => a + p.base, 0), spent, left: cash - spent };
}

/** Hotovosť všetkých, ktorí v mene niečo vybrali (v poradí členov skupiny). */
export function wallets(group: Pick<Group, "members">, txs: Transaction[], currency: string, exclude?: string): Wallet[] {
  return group.members
    .filter((m) => txs.some((t) => isWithdrawal(t) && t.originalCurrency === currency && t.payers[0]?.memberId === m.id))
    .map((m) => wallet(txs, m.id, currency, exclude));
}

/** Všetky hotovosti v skupine: po menách (naposledy použitá prvá), v rámci meny po členoch. */
export function allWallets(group: Pick<Group, "currency" | "members">, txs: Transaction[]): Wallet[] {
  return foreignCurrencies(group, txs).flatMap((c) => wallets(group, txs, c));
}

/**
 * Kurz pre výdavok `amount` (v cudzej mene) z hotovosti: berie sa z najstarších nevyčerpaných výberov,
 * pri prechode cez viac výberov vážený priemer. Čo presiahne všetky výbery, ide kurzom posledného. Bez výberov null.
 */
export function cashRate(w: Wallet, amount: Cents): number | null {
  if (!w.pockets.length) return null;
  const last = w.pockets[w.pockets.length - 1].rate;
  const open = w.pockets.filter((p) => p.left > 0);
  if (amount <= 0) return open[0]?.rate ?? last;
  let need = amount;
  let sum = 0;
  for (const p of open) {
    const take = Math.min(need, p.left);
    sum += take * p.rate;
    need -= take;
    if (need <= 0) break;
  }
  sum += need * last;
  return sum / amount;
}

/** Kurz zaokrúhlený na 6 desatinných miest, ako sa ukladá pri výdavku. */
export const roundRate = (r: number) => Math.round(r * 1e6) / 1e6;
