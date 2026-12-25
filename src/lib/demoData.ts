import { lang } from "./i18n";
import { pick } from "./landing";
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

/** Ukážkové skupiny v jazyku appky (bez odkazu, na server sa neposielajú), aby sa dala appka hneď vyskúšať. */
export function demoData(): Data {
  const t = pick(lang);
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
  add(t("Maroko 2026 (ukážka)", "Morocco 2026 (demo)"), ["Ondrej", "Peter", "Jana"], [
    ["expense", "flights", t("Letenky Viedeň – Marrákeš", "Flights Vienna – Marrakesh"), "2026-09-12", 48600, "Ondrej", t("Spiatočné, 3 osoby", "Return, 3 people")],
    ["expense", "lodging", t("Riad v medine", "Riad in the medina"), "2026-09-12", 33000, "Ondrej", t("4 noci", "4 nights")],
    ["expense", "lodging", "Hostel Essaouira", "2026-09-16", 18900, "Jana"],
    ["expense", "transport", t("Taxi z letiska", "Airport taxi"), "2026-09-12", 3200, "Jana"],
    ["expense", "transport", t("Autobus do Essaouiry", "Bus to Essaouira"), "2026-09-16", 4500, "Peter"],
    ["expense", "food", t("Tajine a čaj", "Tajine and tea"), "2026-09-13", 4562, "Peter", t("Zadané v dirhamoch", "Entered in dirhams"), { originalAmount: 50000, originalCurrency: "MAD", exchangeRate: 0.091241 }],
    ["expense", "food", t("Večera v medine", "Dinner in the medina"), "2026-09-14", 4850, "Ondrej"],
    ["expense", "food", t("Raňajky na terase", "Breakfast on the terrace"), "2026-09-15", 2740, "Jana"],
    ["expense", "attractions", t("Záhrady Majorelle", "Majorelle Garden"), "2026-09-13", 3600, "Ondrej"],
    ["expense", "attractions", t("Výlet do Atlasu", "Atlas day trip"), "2026-09-14", 9000, "Peter", t("Sprievodca a odvoz", "Guide and transport")],
    ["expense", "drinks", t("Mätový čaj a džúsy", "Mint tea and juices"), "2026-09-15", 1380, "Jana"],
    ["transfer", undefined, "Peter → Ondrej", "2026-09-17", 5000, "Peter", t("Čiastočné vyrovnanie", "Partial settlement"), { to: "Ondrej", category: "settlement" }],
  ]);
  add(t("Byt Brno (ukážka)", "Brno flat (demo)"), ["Ondrej", "Jana", "Marta"], [
    ["expense", "other", t("Nájom", "Rent"), "2026-10-01", 54000, "Ondrej"],
    ["expense", "other", t("Elektrina", "Electricity"), "2026-10-05", 5360, "Jana"],
    ["expense", "other", "Internet", "2026-10-08", 2400, "Marta"],
    ["expense", "food", t("Spoločný nákup", "Shared groceries"), "2026-10-10", 4180, "Jana"],
    ["expense", "other", t("Čistiace prostriedky", "Cleaning supplies"), "2026-10-14", 1840, "Marta"],
  ]);
  add(t("Chata Tatry (ukážka)", "Tatras cabin (demo)"), ["Ondrej", "Peter", "Jana", "Marta", "Tomáš"], [
    ["expense", "lodging", t("Ubytovanie", "Accommodation"), "2026-07-08", 21000, "Ondrej"],
    ["expense", "transport", t("Drevo na kúrenie", "Firewood"), "2026-07-09", 2280, "Tomáš", t("Platené hotovosťou chatárovi", "Paid in cash to the cabin owner")],
    ["expense", "food", t("Nákup v Tescu", "Shopping at Tesco"), "2026-07-10", 6320, "Peter", t("Jedlo na dva dni, bez alkoholu", "Food for two days, no alcohol")],
    ["expense", "attractions", t("Lístky na lanovku", "Cable car tickets"), "2026-07-12", 9600, "Marta", t("Skupinová zľava, 4 dospelí + 1 študent", "Group discount, 4 adults + 1 student")],
    ["expense", "food", t("Večera v koliba", "Dinner at the lodge"), "2026-07-12", 4850, "Ondrej", t("Halušky pre všetkých, Peter mal navyše pivo", "Dumplings for everyone, Peter had an extra beer")],
    ["transfer", undefined, "Jana → Marta", "2026-07-11", 2000, "Jana", t("Vrátené za raňajky", "Paid back for breakfast"), { to: "Marta" }],
  ], { archived: true });
  return { groups, transactions: txs, events: [] };
}
