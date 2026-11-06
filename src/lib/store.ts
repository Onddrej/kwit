"use client";

import { useSyncExternalStore } from "react";
import type { Group, Member, Transaction } from "./types";

/**
 * Prototyp ukladá dáta lokálne v prehliadači (localStorage).
 * Celé API je v tomto súbore, aby sa dalo neskôr vymeniť za Supabase bez zásahu do obrazoviek.
 */
export interface Data {
  groups: Group[];
  transactions: Transaction[];
}

const KEY = "kwit:v1";
const empty: Data = { groups: [], transactions: [] };
let cache: Data | null = null;
const listeners = new Set<() => void>();

function load(): Data {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as Data) : empty;
  } catch {
    cache = empty;
  }
  return cache;
}

function commit(next: Data) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* plné úložisko alebo súkromné okno: dáta ostanú aspoň v pamäti */
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      l();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

/** Vráti dáta, alebo null počas renderu na serveri a pred načítaním v prehliadači. */
export function useData(): Data | null {
  return useSyncExternalStore(subscribe, load, () => null);
}

const id = () => crypto.randomUUID();
const now = () => new Date().toISOString();

export function createGroup(input: { name: string; currency: string; photo?: string; members: string[]; meIndex: number }): string {
  const d = load();
  const members: Member[] = input.members.map((name) => ({ id: id(), name }));
  const g: Group = {
    id: id(),
    name: input.name,
    currency: input.currency,
    photo: input.photo,
    members,
    meId: members[input.meIndex]?.id,
    createdAt: now(),
  };
  commit({ ...d, groups: [...d.groups, g] });
  return g.id;
}

export function updateGroup(groupId: string, patch: Partial<Omit<Group, "id">>) {
  const d = load();
  commit({ ...d, groups: d.groups.map((g) => (g.id === groupId ? { ...g, ...patch } : g)) });
}

export function addMember(groupId: string, name: string) {
  const d = load();
  const g = d.groups.find((x) => x.id === groupId);
  if (!g) return;
  updateGroup(groupId, { members: [...g.members, { id: id(), name }] });
}

/** Volajúci musí overiť, že člen má nulový zostatok. */
export function removeMember(groupId: string, memberId: string) {
  const d = load();
  const g = d.groups.find((x) => x.id === groupId);
  if (!g) return;
  updateGroup(groupId, {
    members: g.members.filter((m) => m.id !== memberId),
    meId: g.meId === memberId ? undefined : g.meId,
  });
}

export function deleteGroup(groupId: string) {
  const d = load();
  commit({
    groups: d.groups.filter((g) => g.id !== groupId),
    transactions: d.transactions.filter((t) => t.groupId !== groupId),
  });
}

export function saveTransaction(t: Omit<Transaction, "id" | "createdAt" | "updatedAt"> & { id?: string }): string {
  const d = load();
  if (t.id) {
    const updated = d.transactions.map((x) => (x.id === t.id ? { ...x, ...t, id: x.id, updatedAt: now() } : x));
    commit({ ...d, transactions: updated });
    return t.id;
  }
  const created: Transaction = { ...t, id: id(), createdAt: now(), updatedAt: now() };
  commit({ ...d, transactions: [...d.transactions, created] });
  return created.id;
}

export function deleteTransaction(txId: string) {
  const d = load();
  commit({ ...d, transactions: d.transactions.filter((t) => t.id !== txId) });
}

/** Vymaže všetky lokálne dáta. */
export function resetAll() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nič */
  }
  commit(empty);
}

/** Ukážková skupina z dizajnu, aby sa dala appka hneď vyskúšať. */
export function seedDemo(): string {
  const gid = createGroup({ name: "Chata Tatry", currency: "EUR", members: ["Ondrej", "Peter", "Jana", "Marta", "Tomáš"], meIndex: 0 });
  const g = load().groups.find((x) => x.id === gid)!;
  const [o, p, j, m, t] = g.members.map((x) => x.id);
  const all = (v = 1) => g.members.map((x) => ({ memberId: x.id, value: v }));
  const base = { groupId: gid, type: "expense" as const, splitMode: "equal" as const };
  saveTransaction({ ...base, category: "transport", title: "Drevo na kúrenie", note: "Platené hotovosťou chatárovi", date: "2026-07-09", amount: 2280, payers: [{ memberId: t, amount: 2280 }], shares: all() });
  saveTransaction({ ...base, category: "food", title: "Nákup v Tescu", note: "Jedlo na dva dni, bez alkoholu", date: "2026-07-10", amount: 6320, payers: [{ memberId: p, amount: 6320 }], shares: all() });
  saveTransaction({ ...base, category: "attractions", title: "Lístky na lanovku", note: "Skupinová zľava, 4 dospelí + 1 študent", date: "2026-07-12", amount: 9600, payers: [{ memberId: m, amount: 9600 }], shares: all() });
  saveTransaction({ ...base, category: "food", title: "Večera v koliba", note: "Halušky pre všetkých, Peter mal navyše pivo", date: "2026-07-12", amount: 4850, payers: [{ memberId: o, amount: 4850 }], shares: all() });
  saveTransaction({ ...base, category: "lodging", title: "Ubytovanie", date: "2026-07-08", amount: 21000, payers: [{ memberId: o, amount: 21000 }], shares: all() });
  saveTransaction({ groupId: gid, type: "transfer", title: "Jana → Marta", note: "Vrátené za raňajky", date: "2026-07-11", amount: 2000, payers: [{ memberId: j, amount: 2000 }], splitMode: "exact", shares: [{ memberId: m, value: 2000 }] });
  return gid;
}
