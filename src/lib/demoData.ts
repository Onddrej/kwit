import type { Data } from "./store";
import type { CategoryId, Cents, Group, Member, Transaction } from "./types";

const SUFFIX = "(ukážka)";

/**
 * Staršie verzie pridávali ukážkové skupiny medzi skutočné. Odstránia sa len tie, ktoré majú pôvodný názov
 * ukážky a nie sú na serveri; premenovaná lokálna skupina ostáva, lebo ju už niekto mohol začať používať.
 */
export function withoutOldDemo(data: Data): Data {
  const old = new Set(data.groups.filter((g) => !g.token && g.name.endsWith(SUFFIX)).map((g) => g.id));
  if (!old.size) return data;
  return {
    groups: data.groups.filter((g) => !old.has(g.id)),
    transactions: data.transactions.filter((t) => !old.has(t.groupId)),
    events: data.events.filter((e) => !old.has(e.groupId)),
  };
}

type DemoTx = [type: "expense" | "transfer", category: CategoryId | undefined, title: string, date: string, amount: Cents, payer: string, note?: string, extra?: Partial<Transaction> & { to?: string }];

/** Ukážkové skupiny (bez odkazu, na server sa neposielajú), aby sa dala appka hneď vyskúšať. */
export function demoData(): Data {
  const groups: Group[] = [];
  const txs: Transaction[] = [];
  const at = new Date().toISOString();
  const add = (name: string, names: string[], list: DemoTx[], extra: Partial<Group> = {}) => {
    const members: Member[] = names.map((n) => ({ id: crypto.randomUUID(), name: n }));
    const g: Group = { id: crypto.randomUUID(), name, currency: "EUR", members, meId: members[0].id, createdAt: at, ...extra };
    groups.push(g);
    const mid = (n: string) => members.find((m) => m.name === n)!.id;
    for (const [type, category, title, date, amount, payer, note, extraTx] of list) {
      const { to, ...rest } = extraTx ?? {};
      const transfer = type === "transfer";
      txs.push({
        id: crypto.randomUUID(), groupId: g.id, type, category, title, note, date, amount,
        payers: [{ memberId: mid(payer), amount }],
        splitMode: transfer ? "exact" : "equal",
        shares: transfer ? [{ memberId: mid(to ?? payer), value: amount }] : members.map((m) => ({ memberId: m.id, value: 1 })),
        createdBy: members[0].id, updatedBy: members[0].id, createdAt: at, updatedAt: at,
        ...rest,
      });
    }
  };
  add("Maroko 2026 (ukážka)", ["Ondrej", "Peter", "Jana"], [
    ["expense", "flights", "Letenky Viedeň – Marrákeš", "2026-09-12", 48600, "Ondrej", "Spiatočné, 3 osoby"],
    ["expense", "lodging", "Riad v medine", "2026-09-12", 33000, "Ondrej", "4 noci"],
    ["expense", "lodging", "Hostel Essaouira", "2026-09-16", 18900, "Jana"],
    ["expense", "transport", "Taxi z letiska", "2026-09-12", 3200, "Jana"],
    ["expense", "transport", "Autobus do Essaouiry", "2026-09-16", 4500, "Peter"],
    ["expense", "food", "Tajine a čaj", "2026-09-13", 4562, "Peter", "Zadané v dirhamoch", { originalAmount: 50000, originalCurrency: "MAD", exchangeRate: 0.091241 }],
    ["expense", "food", "Večera v medine", "2026-09-14", 4850, "Ondrej"],
    ["expense", "food", "Raňajky na terase", "2026-09-15", 2740, "Jana"],
    ["expense", "attractions", "Záhrady Majorelle", "2026-09-13", 3600, "Ondrej"],
    ["expense", "attractions", "Výlet do Atlasu", "2026-09-14", 9000, "Peter", "Sprievodca a odvoz"],
    ["expense", "drinks", "Mätový čaj a džúsy", "2026-09-15", 1380, "Jana"],
    ["transfer", undefined, "Peter → Ondrej", "2026-09-17", 5000, "Peter", "Čiastočné vyrovnanie", { to: "Ondrej", category: "settlement" }],
  ]);
  add("Byt Brno (ukážka)", ["Ondrej", "Jana", "Marta"], [
    ["expense", "other", "Nájom", "2026-10-01", 54000, "Ondrej"],
    ["expense", "other", "Elektrina", "2026-10-05", 5360, "Jana"],
    ["expense", "other", "Internet", "2026-10-08", 2400, "Marta"],
    ["expense", "food", "Spoločný nákup", "2026-10-10", 4180, "Jana"],
    ["expense", "other", "Čistiace prostriedky", "2026-10-14", 1840, "Marta"],
  ]);
  add("Chata Tatry (ukážka)", ["Ondrej", "Peter", "Jana", "Marta", "Tomáš"], [
    ["expense", "lodging", "Ubytovanie", "2026-07-08", 21000, "Ondrej"],
    ["expense", "transport", "Drevo na kúrenie", "2026-07-09", 2280, "Tomáš", "Platené hotovosťou chatárovi"],
    ["expense", "food", "Nákup v Tescu", "2026-07-10", 6320, "Peter", "Jedlo na dva dni, bez alkoholu"],
    ["expense", "attractions", "Lístky na lanovku", "2026-07-12", 9600, "Marta", "Skupinová zľava, 4 dospelí + 1 študent"],
    ["expense", "food", "Večera v koliba", "2026-07-12", 4850, "Ondrej", "Halušky pre všetkých, Peter mal navyše pivo"],
    ["transfer", undefined, "Jana → Marta", "2026-07-11", 2000, "Jana", "Vrátené za raňajky", { to: "Marta" }],
  ], { archived: true });
  return { groups, transactions: txs, events: [] };
}
