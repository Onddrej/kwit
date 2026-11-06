"use client";

import { cleanText, LIMITS } from "./limits";
import { useSyncExternalStore } from "react";
import { supabase } from "./supabase";
import type { CategoryId, Cents, Group, HistoryEvent, Member, Transaction } from "./types";

/**
 * Dáta skupín: zdroj pravdy je Supabase, v prehliadači je lokálna kópia (rýchle načítanie, čítanie offline).
 * Zmeny sa zapíšu hneď lokálne a odošlú sa na server cez frontu, ktorá prežije aj výpadok siete.
 * Skupina bez `token` je lokálna ukážka a na server sa neposiela.
 */
export interface Data {
  groups: Group[];
  transactions: Transaction[];
  events: HistoryEvent[];
}

interface Op {
  fn: string;
  groupId: string;
  args: Record<string, unknown>;
}

interface Persisted {
  data: Data;
  outbox: Op[];
}

const KEY = "kwit:v2";
const emptyData: Data = { groups: [], transactions: [], events: [] };
let state: Persisted | null = null;
const listeners = new Set<() => void>();

function load(): Persisted {
  if (state) return state;
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as Persisted) : null;
    state = parsed?.data ? { data: { ...emptyData, ...parsed.data }, outbox: parsed.outbox ?? [] } : { data: emptyData, outbox: [] };
  } catch {
    state = { data: emptyData, outbox: [] };
  }
  return state;
}

function commit(next: Persisted) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* plné úložisko alebo súkromné okno: dáta ostanú aspoň v pamäti */
  }
  listeners.forEach((l) => l());
}

const setData = (fn: (d: Data) => Data) => {
  const s = load();
  commit({ ...s, data: fn(s.data) });
};

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      state = null;
      l();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

const dataSnapshot = () => load().data;

/** Vráti dáta, alebo null počas renderu na serveri a pred načítaním v prehliadači. */
export function useData(): Data | null {
  return useSyncExternalStore(subscribe, dataSnapshot, () => null);
}

/* ---------- stav synchronizácie ---------- */

export interface SyncStatus {
  /** Počet zmien čakajúcich na odoslanie. */
  pending: number;
  /** Server je nedostupný (bez siete). */
  offline: boolean;
}
let status: SyncStatus = { pending: 0, offline: false };
const statusListeners = new Set<() => void>();
const setStatus = (patch: Partial<SyncStatus>) => {
  const next = { ...status, ...patch };
  if (next.pending === status.pending && next.offline === status.offline) return;
  status = next;
  statusListeners.forEach((l) => l());
};
const serverStatus: SyncStatus = { pending: 0, offline: false };
export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (l) => {
      statusListeners.add(l);
      return () => statusListeners.delete(l);
    },
    () => status,
    () => serverStatus,
  );
}

/* ---------- komunikácia so serverom ---------- */

type RpcResult = { data: unknown; error: { message: string; code?: string } | null };
const call = async (fn: string, args: Record<string, unknown>): Promise<RpcResult> => {
  try {
    const { data, error } = await supabase.rpc(fn, args);
    return { data, error };
  } catch (e) {
    return { data: null, error: { message: String(e) } };
  }
};
/** Chyba bez kódu databázy = server sa nepodarilo zastihnúť. */
const isNetworkError = (e: { code?: string } | null) => !!e && !e.code;

let flushing = false;

async function flush() {
  if (flushing) return;
  flushing = true;
  try {
    for (;;) {
      const op = load().outbox[0];
      if (!op) break;
      const { error } = await call(op.fn, op.args);
      if (error && isNetworkError(error)) {
        setStatus({ offline: true });
        return;
      }
      // úspech alebo trvalá chyba (napr. neplatný odkaz): operáciu vyradíme
      const s = load();
      commit({ ...s, outbox: s.outbox.slice(1) });
      setStatus({ offline: false, pending: load().outbox.length });
      if (error) void refreshGroup(op.groupId);
    }
  } finally {
    flushing = false;
    setStatus({ pending: load().outbox.length });
  }
  await refreshAll();
}

function enqueue(groupId: string, fn: string, args: Record<string, unknown>) {
  const g = load().data.groups.find((x) => x.id === groupId);
  if (!g?.token) return; // lokálna ukážka
  const s = load();
  commit({ ...s, outbox: [...s.outbox, { fn, groupId, args: { p_token: g.token, ...args } }] });
  setStatus({ pending: load().outbox.length });
  void flush();
}

/* ---------- načítanie zo servera ---------- */

type Srv = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const nz = <T,>(v: T | null | undefined) => (v === null ? undefined : v);

function fromServer(token: string, srv: Srv, prev?: Group): { group: Group; txs: Transaction[]; events: HistoryEvent[] } {
  const g = srv.group;
  const group: Group = {
    id: g.id,
    token,
    name: g.name,
    currency: g.currency,
    photo: nz(g.photo),
    color: nz(g.color),
    members: srv.members as Member[],
    meId: prev?.meId && (srv.members as Member[]).some((m) => m.id === prev.meId) ? prev.meId : undefined,
    archived: g.archived,
    isOwner: g.isOwner,
    createdAt: g.createdAt,
  };
  const txs: Transaction[] = (srv.transactions as Srv[]).map((t) => ({
    id: t.id,
    groupId: g.id,
    type: t.type,
    category: nz(t.category),
    title: t.title,
    note: nz(t.note),
    date: t.date,
    amount: t.amount,
    originalAmount: nz(t.originalAmount),
    originalCurrency: nz(t.originalCurrency),
    exchangeRate: nz(t.exchangeRate),
    payers: t.payers,
    splitMode: t.splitMode,
    shares: t.shares,
    createdBy: nz(t.createdBy),
    updatedBy: nz(t.updatedBy),
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  }));
  const events: HistoryEvent[] = (srv.events as Srv[]).map((e) => ({
    id: e.id,
    groupId: g.id,
    txId: nz(e.txId),
    action: e.action,
    author: nz(e.author),
    before: nz(e.before),
    after: nz(e.after),
    at: e.at,
  }));
  return { group, txs, events };
}

const hasPending = (groupId: string) => load().outbox.some((o) => o.groupId === groupId);

/** Načíta aktuálny stav skupiny zo servera; ak má lokálne neodoslané zmeny, počká na ne. */
export async function refreshGroup(groupId: string): Promise<boolean> {
  const g = load().data.groups.find((x) => x.id === groupId);
  if (!g?.token || hasPending(groupId)) return true;
  const { data, error } = await call("get_group", { p_token: g.token });
  if (error) {
    if (isNetworkError(error)) setStatus({ offline: true });
    return true;
  }
  setStatus({ offline: false });
  if (hasPending(groupId)) return true; // medzitým pribudla lokálna zmena
  if (!data) {
    // odkaz neplatí (skupina zmazaná alebo odkaz vymenený)
    setData((d) => ({
      groups: d.groups.filter((x) => x.id !== groupId),
      transactions: d.transactions.filter((t) => t.groupId !== groupId),
      events: d.events.filter((e) => e.groupId !== groupId),
    }));
    return false;
  }
  const next = fromServer(g.token, data as Srv, g);
  setData((d) => ({
    groups: d.groups.map((x) => (x.id === groupId ? next.group : x)),
    transactions: [...d.transactions.filter((t) => t.groupId !== groupId), ...next.txs],
    events: [...d.events.filter((e) => e.groupId !== groupId), ...next.events],
  }));
  return true;
}

export async function refreshAll() {
  await Promise.all(load().data.groups.filter((g) => g.token).map((g) => refreshGroup(g.id)));
}

/** Pripojí skupinu podľa odkazu a vráti jej id (alebo null, ak odkaz neplatí). */
export async function joinGroup(token: string): Promise<string | null> {
  const known = load().data.groups.find((g) => g.token === token);
  if (known) return known.id;
  const { data, error } = await call("get_group", { p_token: token });
  if (error || !data) return null;
  const next = fromServer(token, data as Srv);
  setData((d) => ({
    groups: [...d.groups.filter((x) => x.id !== next.group.id), next.group],
    transactions: [...d.transactions.filter((t) => t.groupId !== next.group.id), ...next.txs],
    events: [...d.events.filter((e) => e.groupId !== next.group.id), ...next.events],
  }));
  return next.group.id;
}

/** Správcove skupiny z účtu (po prihlásení sa objavia aj v inom zariadení). */
export async function syncOwned() {
  const { data, error } = await call("list_my_groups", {});
  if (error || !Array.isArray(data)) return;
  for (const row of data as { id: string; token: string }[]) {
    const known = load().data.groups.find((g) => g.id === row.id);
    if (!known) await joinGroup(row.token);
    else if (known.token !== row.token) {
      setData((d) => ({ ...d, groups: d.groups.map((g) => (g.id === row.id ? { ...g, token: row.token } : g)) }));
    }
  }
  await refreshAll();
}

let started = false;
/** Spustí pravidelnú synchronizáciu (volá sa raz z koreňa aplikácie). */
export function startSync() {
  if (started) return () => {};
  started = true;
  load();
  setStatus({ pending: load().outbox.length });
  void flush();
  void refreshAll();
  const tick = () => {
    if (document.visibilityState === "visible") {
      void flush();
      void refreshAll();
    }
  };
  const timer = setInterval(tick, 15000);
  document.addEventListener("visibilitychange", tick);
  window.addEventListener("online", tick);
  return () => {
    started = false;
    clearInterval(timer);
    document.removeEventListener("visibilitychange", tick);
    window.removeEventListener("online", tick);
  };
}

/* ---------- zmeny ---------- */

const id = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const byId = (groupId: string) => load().data.groups.find((g) => g.id === groupId);

/** Založí skupinu na serveri (len prihlásený správca). Vráti id skupiny. */
export async function createGroup(input: { name: string; currency: string; photo?: string; color?: number; members: string[]; meIndex: number }): Promise<string> {
  const members: Member[] = input.members.slice(0, LIMITS.members).map((name) => ({ id: id(), name: cleanText(name).slice(0, LIMITS.member) }));
  const { data, error } = await call("create_group", {
    p_name: cleanText(input.name).slice(0, LIMITS.group),
    p_currency: input.currency,
    p_photo: input.photo ?? null,
    p_members: members,
  });
  if (error || !data) throw new Error(isNetworkError(error) ? "Server je nedostupný. Skús to znova s pripojením na internet." : "Skupinu sa nepodarilo vytvoriť. Si prihlásený?");
  const { id: gid, token } = data as { id: string; token: string };
  await joinGroup(token);
  updateGroup(gid, { meId: members[input.meIndex]?.id, ...(input.color !== undefined ? { color: input.color } : {}) });
  return gid;
}

export function updateGroup(groupId: string, patch: Partial<Pick<Group, "name" | "currency" | "photo" | "color" | "meId">>) {
  if (typeof patch.name === "string") {
    const n = cleanText(patch.name).slice(0, LIMITS.group);
    if (!n) return;
    patch = { ...patch, name: n };
  }
  setData((d) => ({ ...d, groups: d.groups.map((g) => (g.id === groupId ? { ...g, ...patch } : g)) }));
  const g = byId(groupId);
  if (g && ("name" in patch || "currency" in patch || "photo" in patch)) {
    enqueue(groupId, "update_group", { p_name: g.name, p_currency: g.currency, p_photo: g.photo ?? null });
  }
  if (g && typeof patch.color === "number") enqueue(groupId, "set_group_color", { p_color: patch.color });
}

export function addMember(groupId: string, name: string): string {
  const m: Member = { id: id(), name: cleanText(name).slice(0, LIMITS.member) };
  setData((d) => ({ ...d, groups: d.groups.map((g) => (g.id === groupId ? { ...g, members: [...g.members, m] } : g)) }));
  enqueue(groupId, "add_member", { p_id: m.id, p_name: m.name });
  return m.id;
}

/** Volajúci musí overiť, že člen má nulový zostatok a žiadne transakcie. */
export function removeMember(groupId: string, memberId: string) {
  setData((d) => ({
    ...d,
    groups: d.groups.map((g) =>
      g.id === groupId ? { ...g, members: g.members.filter((m) => m.id !== memberId), meId: g.meId === memberId ? undefined : g.meId } : g,
    ),
  }));
  enqueue(groupId, "remove_member", { p_id: memberId });
}

/** Odstráni skupinu z tohto zariadenia (údaje na serveri ostávajú, vrátiť sa dá odkazom). */
export function forgetGroup(groupId: string) {
  const s = load();
  commit({
    data: {
      groups: s.data.groups.filter((g) => g.id !== groupId),
      transactions: s.data.transactions.filter((t) => t.groupId !== groupId),
      events: s.data.events.filter((e) => e.groupId !== groupId),
    },
    outbox: s.outbox.filter((o) => o.groupId !== groupId),
  });
  setStatus({ pending: load().outbox.length });
}

/** Správca: natrvalo zmaže skupinu na serveri aj v tomto zariadení. */
export async function deleteGroup(groupId: string) {
  const g = byId(groupId);
  if (g?.token) {
    const { error } = await call("delete_group", { p_group_id: groupId });
    if (error) throw new Error("Skupinu sa nepodarilo zmazať.");
  }
  forgetGroup(groupId);
}

/** Správca: archivuje alebo obnoví skupinu (archivovaná je len na čítanie). */
export async function setArchived(groupId: string, archived: boolean) {
  const { error } = await call("set_archived", { p_group_id: groupId, p_archived: archived });
  if (error) throw new Error("Zmenu sa nepodarilo uložiť.");
  setData((d) => ({ ...d, groups: d.groups.map((g) => (g.id === groupId ? { ...g, archived } : g)) }));
}

/** Správca: vygeneruje nový odkaz, starý prestane platiť. */
export async function regenerateLink(groupId: string): Promise<string> {
  const { data, error } = await call("regenerate_token", { p_group_id: groupId });
  if (error || typeof data !== "string") throw new Error("Odkaz sa nepodarilo vymeniť.");
  setData((d) => ({ ...d, groups: d.groups.map((g) => (g.id === groupId ? { ...g, token: data } : g)) }));
  return data;
}

type NewTx = Omit<Transaction, "id" | "createdAt" | "updatedAt" | "createdBy" | "updatedBy"> & { id?: string };

const txPayload = (t: Transaction) => ({
  id: t.id,
  type: t.type,
  category: t.category ?? null,
  title: t.title,
  note: t.note ?? null,
  date: t.date,
  amount: t.amount,
  originalAmount: t.originalAmount ?? null,
  originalCurrency: t.originalCurrency ?? null,
  exchangeRate: t.exchangeRate ?? null,
  payers: t.payers,
  splitMode: t.splitMode,
  shares: t.shares,
});

export function saveTransaction(input: NewTx): string {
  const t: NewTx = { ...input, title: cleanText(input.title).slice(0, LIMITS.title), note: cleanText(input.note ?? "").slice(0, LIMITS.note) || undefined };
  const g = byId(t.groupId);
  const author = g?.meId;
  const existing = t.id ? load().data.transactions.find((x) => x.id === t.id) : undefined;
  const tx: Transaction = existing
    ? { ...existing, ...t, id: existing.id, updatedBy: author, updatedAt: now() }
    : { ...t, id: id(), createdBy: author, updatedBy: author, createdAt: now(), updatedAt: now() };
  setData((d) => ({
    ...d,
    transactions: existing ? d.transactions.map((x) => (x.id === tx.id ? tx : x)) : [...d.transactions, tx],
  }));
  enqueue(t.groupId, "save_transaction", { p_tx: txPayload(tx), p_author: author ?? null });
  return tx.id;
}

export function deleteTransaction(txId: string) {
  const tx = load().data.transactions.find((t) => t.id === txId);
  if (!tx) return;
  setData((d) => ({ ...d, transactions: d.transactions.filter((t) => t.id !== txId) }));
  enqueue(tx.groupId, "delete_transaction", { p_id: txId, p_author: byId(tx.groupId)?.meId ?? null });
}

/** Vymaže všetky lokálne dáta tohto zariadenia (na serveri nič nemení). */
export function resetAll() {
  commit({ data: emptyData, outbox: [] });
  setStatus({ pending: 0 });
}

/** Lokálne ukážkové skupiny (bez servera), aby sa dala appka hneď vyskúšať. Vráti id skupiny Maroko. */
type DemoTx = [type: "expense" | "transfer", category: CategoryId | undefined, title: string, date: string, amount: Cents, payer: string, note?: string, extra?: Partial<Transaction> & { to?: string }];

export function seedDemo(): string {
  const groups: Group[] = [];
  const txs: Transaction[] = [];
  const add = (name: string, names: string[], list: DemoTx[], extra: Partial<Group> = {}) => {
    const members: Member[] = names.map((n) => ({ id: id(), name: n }));
    const g: Group = { id: id(), name, currency: "EUR", members, meId: members[0].id, createdAt: now(), ...extra };
    groups.push(g);
    const mid = (n: string) => members.find((m) => m.name === n)!.id;
    for (const [type, category, title, date, amount, payer, note, extraTx] of list) {
      const { to, ...rest } = extraTx ?? {};
      const transfer = type === "transfer";
      txs.push({
        id: id(), groupId: g.id, type, category, title, note, date, amount,
        payers: [{ memberId: mid(payer), amount }],
        splitMode: transfer ? "exact" : "equal",
        shares: transfer ? [{ memberId: mid(to ?? payer), value: amount }] : members.map((m) => ({ memberId: m.id, value: 1 })),
        createdBy: members[0].id, updatedBy: members[0].id, createdAt: now(), updatedAt: now(),
        ...rest,
      });
    }
    return g.id;
  };
  const maroko = add("Maroko 2026 (ukážka)", ["Ondrej", "Peter", "Jana"], [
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
  setData((d) => ({ ...d, groups: [...d.groups, ...groups], transactions: [...d.transactions, ...txs] }));
  return maroko;
}
