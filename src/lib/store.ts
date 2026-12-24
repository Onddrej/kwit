"use client";

import { money } from "./format";
import { normalizeIban } from "./iban";
import { cleanText, LIMITS } from "./limits";
import { useSyncExternalStore } from "react";
import { syncGroupOrder } from "./groupOrderStore";
import { supabase } from "./supabase";
import { errorKind, failureReason, type RpcError } from "./sync";
import { OTHER } from "./categories";
import { parseInvite } from "./invite";
import type { Category, CategoryId, Cents, Group, HistoryEvent, Member, Transaction } from "./types";

/**
 * Dáta skupín: zdroj pravdy je Supabase, v prehliadači je lokálna kópia (rýchle načítanie, čítanie offline).
 * Bez pripojenia sa dá len pridávať (nový výdavok alebo prevod): zapíše sa hneď lokálne a odošle sa cez frontu,
 * ktorá prežije aj výpadok siete. Všetko, čo mení alebo maže existujúce veci (úprava a zmazanie transakcie,
 * členovia, nastavenia skupiny), ide na server priamo a lokálne sa zapíše až po jeho potvrdení. Vo fronte tak
 * nikdy neleží stará úprava, ktorá by po týždni prepísala, čo medzitým urobili ostatní.
 * Zmena sa z fronty nikdy nezahodí potichu: pri dočasnej chybe čaká, pri odmietnutí serverom sa presunie
 * medzi neuložené (`failed`), kde ju používateľ vidí a môže ju poslať znova.
 * Skupina bez `token` je lokálna ukážka a na server sa neposiela.
 */
export interface Data {
  groups: Group[];
  transactions: Transaction[];
  events: HistoryEvent[];
}

interface Op {
  id: string;
  fn: string;
  groupId: string;
  args: Record<string, unknown>;
  /** Popis zmeny pre používateľa (zobrazí sa, ak ju server odmietne). */
  label: string;
}

/** Zmena, ktorú server odmietol. Ostáva uložená, kým ju používateľ nepošle znova alebo nezahodí. */
export interface FailedOp extends Op {
  error: string;
  at: string;
}

interface Persisted {
  data: Data;
  outbox: Op[];
  failed: FailedOp[];
}

const KEY = "kwit:v2";
const emptyData: Data = { groups: [], transactions: [], events: [] };
let state: Persisted | null = null;
const listeners = new Set<() => void>();

const newId = () => crypto.randomUUID();

function load(): Persisted {
  if (state) return state;
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<Persisted>) : null;
    state = parsed?.data
      ? {
          data: { ...emptyData, ...parsed.data },
          // staršie verzie ukladali operácie bez id a popisu
          outbox: (parsed.outbox ?? []).map((o) => ({ ...o, id: o.id ?? newId(), label: o.label ?? "Zmena v skupine" })),
          failed: parsed.failed ?? [],
        }
      : { data: emptyData, outbox: [], failed: [] };
  } catch {
    state = { data: emptyData, outbox: [], failed: [] };
  }
  state = { ...state, data: withPending(state.data, state.outbox) };
  return state;
}

/**
 * Doplní do dát transakcie, ktoré čakajú vo fronte, ale v uloženej kópii chýbajú (kópia sa pri plnom úložisku
 * ukladá bez transakcií). Čakajúci výdavok je tak po opätovnom otvorení appky stále viditeľný.
 */
function withPending(data: Data, outbox: Op[]): Data {
  const have = new Set(data.transactions.map((t) => t.id));
  const deleted = new Set(outbox.filter((o) => o.fn === "delete_transaction").map((o) => o.args.p_id as string));
  const added = new Map<string, Transaction>();
  for (const op of outbox) {
    if (op.fn !== "save_transaction" || !data.groups.some((g) => g.id === op.groupId)) continue;
    const t = op.args.p_tx as Record<string, unknown> & { id: string };
    if (have.has(t.id) || deleted.has(t.id)) continue;
    const author = (op.args.p_author as string | null) ?? undefined;
    const at = new Date().toISOString();
    const clean = Object.fromEntries(Object.entries(t).filter(([, v]) => v !== null));
    added.set(t.id, { ...(clean as unknown as Transaction), groupId: op.groupId, createdBy: author, updatedBy: author, createdAt: at, updatedAt: at, pending: true });
  }
  return added.size ? { ...data, transactions: [...data.transactions, ...added.values()] } : data;
}

/** Kópia bez toho, čo sa dá znova stiahnuť zo servera (fotky a história). Použije sa, keď je úložisko plné. */
function slim(p: Persisted): Persisted {
  return {
    ...p,
    data: {
      ...p.data,
      // bez verzie sa skupina pri najbližšej synchronizácii stiahne celá znova
      groups: p.data.groups.map((g) => (g.token ? { ...g, photo: undefined, version: undefined } : g)),
      events: [],
    },
  };
}

/** Najmenšia kópia: len skupiny a neodoslané zmeny. Transakcie sa po otvorení appky stiahnu zo servera znova. */
function minimal(p: Persisted): Persisted {
  const s = slim(p);
  return { ...s, data: { ...s.data, transactions: s.data.transactions.filter((t) => !s.data.groups.find((g) => g.id === t.groupId)?.token) } };
}

/**
 * Uloží stav do zariadenia. Keď je úložisko plné, skúša postupne menšie kópie, aby sa zachovali aspoň
 * neodoslané zmeny. Vráti "ok", "low" (uložená len najmenšia kópia) alebo "none" (nepodarilo sa uložiť nič).
 */
function persist(next: Persisted): "ok" | "low" | "none" {
  const tiers: [() => Persisted, "ok" | "low"][] = [[() => next, "ok"], [() => slim(next), "ok"], [() => minimal(next), "low"]];
  for (const [make, result] of tiers) {
    try {
      localStorage.setItem(KEY, JSON.stringify(make()));
      return result;
    } catch {
      /* plné úložisko alebo súkromné okno: skúsime menšiu kópiu */
    }
  }
  return "none";
}

function commit(next: Persisted) {
  state = next;
  const stored = persist(next);
  // "none": dáta ostali len v pamäti, používateľ dostane výrazné upozornenie
  setStatus({ storageFull: stored === "none", storageLow: stored === "low", pending: next.outbox.length, failed: next.failed.length });
  listeners.forEach((l) => l());
}

const setData = (fn: (d: Data) => Data) => {
  const s = load();
  commit({ ...s, data: fn(s.data) });
};

let storageHooked = false;
/** Zmeny z iného okna appky: načítame ich z úložiska (ak toto okno nemá stav, ktorý sa nepodarilo uložiť). */
function hookStorage() {
  if (storageHooked) return;
  storageHooked = true;
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY || status.storageFull) return;
    state = null;
    const s = load();
    setStatus({ pending: s.outbox.length, failed: s.failed.length });
    listeners.forEach((l) => l());
  });
}

function subscribe(l: () => void) {
  hookStorage();
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

const dataSnapshot = () => load().data;

/** Vráti dáta, alebo null počas renderu na serveri a pred načítaním v prehliadači. */
export function useData(): Data | null {
  return useSyncExternalStore(subscribe, dataSnapshot, () => null);
}

const noFailed: FailedOp[] = [];
/** Zmeny, ktoré server odmietol a čakajú na rozhodnutie používateľa. */
export function useFailed(): FailedOp[] {
  return useSyncExternalStore(subscribe, () => load().failed, () => noFailed);
}

/* ---------- stav synchronizácie ---------- */

export interface SyncStatus {
  /** Počet zmien čakajúcich na odoslanie. */
  pending: number;
  /** Server je nedostupný (bez siete alebo dočasná chyba servera). */
  offline: boolean;
  /** Počet zmien, ktoré server odmietol. */
  failed: number;
  /** Úložisko zariadenia je plné: zmeny sú len v pamäti a po zatvorení appky by sa stratili. */
  storageFull: boolean;
  /** Úložisko je takmer plné: uložené sú len skupiny a neodoslané zmeny, ostatné sa stiahne zo servera. */
  storageLow: boolean;
}
let status: SyncStatus = { pending: 0, offline: false, failed: 0, storageFull: false, storageLow: false };
const statusListeners = new Set<() => void>();
function setStatus(patch: Partial<SyncStatus>) {
  const next = { ...status, ...patch };
  if (next.pending === status.pending && next.offline === status.offline && next.failed === status.failed && next.storageFull === status.storageFull && next.storageLow === status.storageLow) return;
  status = next;
  statusListeners.forEach((l) => l());
}
const serverStatus: SyncStatus = { pending: 0, offline: false, failed: 0, storageFull: false, storageLow: false };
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

type RpcResult = { data: unknown; error: RpcError | null };
/** Dopyt na server s časovým limitom, aby zaseknuté spojenie neblokovalo frontu ani tlačidlo Uložiť. */
const call = async (fn: string, args: Record<string, unknown>, timeoutMs = 30000): Promise<RpcResult> => {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  try {
    const { data, error, status: http } = await supabase.rpc(fn, args).abortSignal(abort.signal);
    return { data, error: error ? { message: error.message, code: error.code, status: http } : null };
  } catch (e) {
    return { data: null, error: { message: String(e) } };
  } finally {
    clearTimeout(timer);
  }
};

const isSaveOf = (txId: string) => (o: Op) => o.fn === "save_transaction" && (o.args.p_tx as { id: string }).id === txId;

/**
 * Zmena, ktorá sa smie urobiť len s pripojením: pošle sa hneď a čaká sa na potvrdenie servera.
 * Pri neúspechu vyhodí chybu so zrozumiteľnou správou a volajúci lokálne nič nezapíše.
 */
async function online(groupId: string, fn: string, args: Record<string, unknown>): Promise<unknown> {
  const g = load().data.groups.find((x) => x.id === groupId);
  if (!g?.token) return; // lokálna ukážka: server sa nepoužíva
  const { data, error } = await call(fn, { p_token: g.token, ...args }, 15000);
  if (!error) {
    setStatus({ offline: false });
    return data;
  }
  if (errorKind(error) === "permanent") throw new Error(failureReason(error.message));
  setStatus({ offline: true });
  throw new Error("Bez pripojenia sa táto zmena nedá uložiť. Skús to znova, keď budeš online.");
}

let flushing = false;

/** Odošle frontu po jednej zmene. Vráti skupiny, v ktorých server nejakú zmenu odmietol. */
async function drain(): Promise<Set<string>> {
  const rejected = new Set<string>();
  for (;;) {
    const op = load().outbox[0];
    if (!op) break;
    const { error } = await call(op.fn, op.args);
    if (error && errorKind(error) !== "permanent") {
      // server je nedostupný alebo má dočasnú chybu: zmena ostáva vo fronte a skúsi sa neskôr
      setStatus({ offline: true });
      break;
    }
    setStatus({ offline: false });
    const s = load();
    // zmenu vyraďujeme podľa id, nie podľa poradia (frontu mohlo medzitým zmeniť iné okno)
    const outbox = s.outbox.filter((o) => o.id !== op.id);
    if (error) {
      rejected.add(op.groupId);
      commit({ ...s, outbox, failed: [...s.failed.filter((f) => f.id !== op.id), { ...op, error: error.message, at: now() }] });
    } else {
      // odoslaný výdavok už nie je „čakajúci" (ak vo fronte nečaká ešte jeho novšia verzia)
      const sentId = op.fn === "save_transaction" ? (op.args.p_tx as { id: string }).id : null;
      const data = sentId && !outbox.some(isSaveOf(sentId)) ? { ...s.data, transactions: s.data.transactions.map((t) => (t.id === sentId ? { ...t, pending: undefined } : t)) } : s.data;
      commit({ ...s, data, outbox });
    }
  }
  return rejected;
}

async function flush() {
  if (flushing) return;
  flushing = true;
  let rejected = new Set<string>();
  try {
    const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
    if (locks?.request) {
      // frontu odosiela vždy len jedno okno appky, inak by sa zmeny posielali dvakrát
      const got = await locks.request("kwit:flush", { ifAvailable: true }, async (lock) => {
        if (!lock) return false;
        rejected = await drain();
        return true;
      });
      if (!got && load().outbox.length) setTimeout(() => void sync(), 2000);
    } else rejected = await drain();
  } finally {
    flushing = false;
  }
  // po odmietnutí sa lokálny stav skupiny vráti k tomu, čo je naozaj na serveri
  await Promise.all([...rejected].map((gid) => refreshGroup(gid)));
}

/** Odošle čakajúce zmeny a potom načíta, čo sa zmenilo na serveri. */
async function sync() {
  await flush();
  await refreshAll();
}

function enqueue(groupId: string, fn: string, args: Record<string, unknown>, label: string) {
  const g = load().data.groups.find((x) => x.id === groupId);
  if (!g?.token) return; // lokálna ukážka
  const s = load();
  commit({ ...s, outbox: [...s.outbox, { id: newId(), fn, groupId, args: { p_token: g.token, ...args }, label: `${label} · ${g.name}` }] });
  void sync();
}

/** Pošle odmietnutú zmenu znova (s aktuálnym odkazom skupiny, ak sa medzitým zmenil). */
export function retryFailed(opId: string) {
  const s = load();
  const op = s.failed.find((f) => f.id === opId);
  if (!op) return;
  const token = s.data.groups.find((g) => g.id === op.groupId)?.token;
  const { error: _error, at: _at, ...rest } = op;
  void _error;
  void _at;
  commit({ ...s, failed: s.failed.filter((f) => f.id !== opId), outbox: [...s.outbox, { ...rest, args: token ? { ...op.args, p_token: token } : op.args }] });
  void sync();
}

/** Natrvalo zahodí odmietnutú zmenu. */
export function discardFailed(opId: string) {
  const s = load();
  commit({ ...s, failed: s.failed.filter((f) => f.id !== opId) });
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
    photoThumb: nz(g.photoThumb),
    color: nz(g.color),
    categories: Array.isArray(g.categories) && g.categories.length ? (g.categories as Category[]) : undefined,
    members: (srv.members as Srv[]).map((m) => ({
      id: m.id,
      name: m.name,
      ...(m.iban ? { iban: m.iban as string } : {}),
      ...(m.ibanChangedAt ? { ibanChangedAt: m.ibanChangedAt as string } : {}),
      ...(m.ibanChangedBy ? { ibanChangedBy: m.ibanChangedBy as string } : {}),
    })),
    meId: prev?.meId && (srv.members as Srv[]).some((m) => m.id === prev.meId) ? prev.meId : undefined,
    archived: g.archived,
    isOwner: g.isOwner,
    createdAt: g.createdAt,
    version: nz(g.version),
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

const refreshing = new Map<string, Promise<boolean>>();

/** Načíta aktuálny stav skupiny zo servera; ak má lokálne neodoslané zmeny, počká na ne. */
export function refreshGroup(groupId: string): Promise<boolean> {
  // súbežné volania pre tú istú skupinu zdieľajú jednu požiadavku
  const running = refreshing.get(groupId);
  if (running) return running;
  const p = fetchGroup(groupId).finally(() => refreshing.delete(groupId));
  refreshing.set(groupId, p);
  return p;
}

async function fetchGroup(groupId: string): Promise<boolean> {
  const g = load().data.groups.find((x) => x.id === groupId);
  if (!g?.token || hasPending(groupId)) return true;
  const { data, error } = await call("get_group", { p_token: g.token });
  if (error) {
    if (errorKind(error) !== "permanent") setStatus({ offline: true });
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
  const cur = load().data.groups.find((x) => x.id === groupId);
  if (!cur) return true; // skupina bola medzitým odstránená zo zariadenia
  const next = fromServer(g.token, data as Srv, cur);
  // staršia odpoveď, ktorá dorazila neskoro, nesmie prepísať novší stav
  if (typeof cur.version === "number" && typeof next.group.version === "number" && next.group.version < cur.version) return true;
  setData((d) => ({
    groups: d.groups.map((x) => (x.id === groupId ? next.group : x)),
    transactions: [...d.transactions.filter((t) => t.groupId !== groupId), ...next.txs],
    events: [...d.events.filter((e) => e.groupId !== groupId), ...next.events],
  }));
  return true;
}

/** Vie server povedať len verzie skupín (migrácia 007)? null = ešte nevieme. */
let versionsSupported: boolean | null = null;
let refreshingAll: Promise<void> | null = null;

/**
 * Načíta zo servera skupiny, ktoré sa zmenili. Jedným malým dopytom zistí verzie všetkých skupín
 * a celú skupinu (transakcie, fotku, históriu) sťahuje len vtedy, keď sa jej verzia líši od lokálnej.
 * `force` stiahne všetky skupiny bez ohľadu na verziu (napr. po prihlásení, keď sa mení, kto je správca).
 */
export function refreshAll(force = false): Promise<void> {
  if (refreshingAll && !force) return refreshingAll;
  const p = doRefreshAll(force).finally(() => {
    if (refreshingAll === p) refreshingAll = null;
  });
  refreshingAll = p;
  return p;
}

async function doRefreshAll(force: boolean) {
  const groups = load().data.groups.filter((g) => g.token);
  if (!groups.length) return;
  let changed = groups;
  if (!force && versionsSupported !== false) {
    const { data, error } = await call("get_versions", { p_tokens: groups.map((g) => g.token) });
    if (error) {
      if (errorKind(error) !== "permanent") {
        setStatus({ offline: true });
        return;
      }
      versionsSupported = false; // server funkciu ešte nemá: sťahujeme celé skupiny ako doteraz
    } else if (data && typeof data === "object") {
      versionsSupported = true;
      setStatus({ offline: false });
      const versions = data as Record<string, number>;
      // skupina, ktorá vo výsledku chýba, má neplatný odkaz: overí sa plným načítaním
      changed = groups.filter((g) => versions[g.token!] === undefined || versions[g.token!] !== g.version);
    }
  }
  await Promise.all(changed.map((g) => refreshGroup(g.id)));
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

let ownedFor: string | null = null;
let ownedAt = 0;

/**
 * Správcove skupiny z účtu (po prihlásení sa objavia aj v inom zariadení). `userId` je prihlásený správca
 * alebo null po odhlásení. Volá sa pri každej zmene prihlásenia, preto sa opakované volania obmedzujú.
 */
export async function syncOwned(userId: string | null) {
  const userChanged = userId !== ownedFor;
  if (!userChanged && Date.now() - ownedAt < 60_000) return;
  ownedFor = userId;
  ownedAt = Date.now();
  if (userId) {
    void syncGroupOrder(true);
    const { data, error } = await call("list_my_groups", {});
    if (!error && Array.isArray(data)) {
      for (const row of data as { id: string; token: string }[]) {
        const known = load().data.groups.find((g) => g.id === row.id);
        if (!known) await joinGroup(row.token);
        else if (known.token !== row.token) {
          setData((d) => ({ ...d, groups: d.groups.map((g) => (g.id === row.id ? { ...g, token: row.token } : g)) }));
        }
      }
    }
  }
  // kto je správca, sa vo verzii skupiny neprejaví: po zmene prihlásenia načítame všetko znova
  await refreshAll(userChanged);
}

let started = false;
/** Spustí pravidelnú synchronizáciu (volá sa raz z koreňa aplikácie). */
export function startSync() {
  if (started) return () => {};
  started = true;
  hookStorage();
  const s = load();
  setStatus({ pending: s.outbox.length, failed: s.failed.length, offline: !navigator.onLine });
  // požiadame prehliadač, aby dáta appky nemazal pri nedostatku miesta (nainštalovaná appka to dostane automaticky)
  void navigator.storage?.persist?.().catch(() => {});
  void sync();
  const tick = () => {
    if (document.visibilityState !== "visible") return;
    void sync();
    void syncGroupOrder();
  };
  // po návrate do appky hneď, nie až o minútu: poradie skupín sa mohlo zmeniť v inom zariadení
  const back = () => {
    if (document.visibilityState === "visible") void syncGroupOrder(true);
  };
  const offline = () => setStatus({ offline: true });
  const timer = setInterval(tick, 15000);
  document.addEventListener("visibilitychange", tick);
  document.addEventListener("visibilitychange", back);
  window.addEventListener("online", tick);
  window.addEventListener("offline", offline);
  return () => {
    started = false;
    clearInterval(timer);
    document.removeEventListener("visibilitychange", tick);
    document.removeEventListener("visibilitychange", back);
    window.removeEventListener("online", tick);
    window.removeEventListener("offline", offline);
  };
}

/* ---------- zmeny ---------- */

const id = newId;
const now = () => new Date().toISOString();
const byId = (groupId: string) => load().data.groups.find((g) => g.id === groupId);

/** Založí skupinu na serveri (len prihlásený správca). Vráti id skupiny. */
export async function createGroup(input: { name: string; currency: string; photo?: string; photoThumb?: number; color?: number; members: string[]; meIndex: number }): Promise<string> {
  const members: Member[] = input.members.slice(0, LIMITS.members).map((name) => ({ id: id(), name: cleanText(name).slice(0, LIMITS.member) }));
  const { data, error } = await call("create_group", {
    p_name: cleanText(input.name).slice(0, LIMITS.group),
    p_currency: input.currency,
    p_photo: input.photo ?? null,
    p_members: members,
  });
  if (error || !data) throw new Error(error && errorKind(error) !== "permanent" ? "Server je nedostupný. Skús to znova s pripojením na internet." : "Skupinu sa nepodarilo vytvoriť. Si prihlásený?");
  const { id: gid, token } = data as { id: string; token: string };
  await joinGroup(token);
  setMe(gid, members[input.meIndex]?.id);
  // farba je len ozdoba: ak sa ju nepodarí uložiť, skupina je aj tak založená
  if (input.color !== undefined) await updateGroup(gid, { color: input.color }).catch(() => {});
  if (input.photo && input.photoThumb !== undefined && input.photoThumb !== 50) await updateGroup(gid, { photoThumb: input.photoThumb }).catch(() => {});
  return gid;
}

/** Ktorý člen som ja v tomto zariadení. Ukladá sa len lokálne, preto funguje aj bez pripojenia. */
export function setMe(groupId: string, memberId: string | undefined) {
  setData((d) => ({ ...d, groups: d.groups.map((g) => (g.id === groupId ? { ...g, meId: memberId } : g)) }));
}

/**
 * Zmení názov, fotku (aj s polohou miniatúry) alebo farbu skupiny. Len s pripojením. Mena sa po založení nemení,
 * preto tu chýba.
 */
export async function updateGroup(groupId: string, patch: Partial<Pick<Group, "name" | "photo" | "photoThumb" | "color">>) {
  const g = byId(groupId);
  if (!g) return;
  if (typeof patch.name === "string") {
    const n = cleanText(patch.name).slice(0, LIMITS.group);
    if (!n) return;
    patch = { ...patch, name: n };
  }
  const next = { ...g, ...patch };
  if (g.token && ("name" in patch || "photo" in patch)) {
    // server ukladá názov a fotku naraz: to, čo sa nemení, vezmeme čerstvé zo servera, lebo lokálna kópia
    // môže byť stará alebo (pri plnom úložisku) bez fotky a prepísala by novšiu
    const srv = (await online(groupId, "get_group", {})) as Srv | null;
    if (!srv) throw new Error(failureReason("neplatný odkaz"));
    await online(groupId, "update_group", {
      p_name: "name" in patch ? next.name : srv.group.name,
      p_currency: g.currency,
      p_photo: ("photo" in patch ? next.photo : srv.group.photo) ?? null,
    });
  }
  if (typeof patch.color === "number") await online(groupId, "set_group_color", { p_color: patch.color });
  if (typeof patch.photoThumb === "number" && next.photo) {
    try {
      await online(groupId, "set_group_photo_thumb", { p_thumb: Math.round(Math.min(100, Math.max(0, patch.photoThumb))) });
    } catch (e) {
      // bez migrácie 014 server funkciu nepozná: fotka je uložená, miniatúra ostane zo stredu ako doteraz
      if (!(e instanceof Error && /aktualizácia databázy/.test(e.message))) throw e;
      patch = { ...patch, photoThumb: undefined };
    }
  }
  setData((d) => ({ ...d, groups: d.groups.map((x) => (x.id === groupId ? { ...x, ...patch } : x)) }));
  void sync();
}

/**
 * Správca: uloží celý zoznam kategórií skupiny (migrácia 009). Len s pripojením. `moved` sú id zmazaných
 * vlastných kategórií, ktorých výdavky sa presunú do „Iné“ (server to urobí naraz a zapíše jeden záznam do histórie).
 */
export async function saveCategories(groupId: string, next: Category[], moved: string[] = []) {
  const g = byId(groupId);
  if (!g) return;
  const clean: Category[] = next.map((c) => ({
    id: c.id,
    label: cleanText(c.label).slice(0, LIMITS.category),
    icon: c.icon,
    color: c.color,
    ...(c.hidden && c.id !== OTHER ? { hidden: true } : {}),
  }));
  if (g.token) {
    const { error } = await call("save_categories", { p_group_id: groupId, p_categories: clean, p_moved: moved, p_author: g.meId ?? null }, 15000);
    if (error) {
      if (errorKind(error) === "permanent") throw new Error(failureReason(error.message));
      setStatus({ offline: true });
      throw new Error("Bez pripojenia sa kategórie nedajú uložiť. Skús to znova, keď budeš online.");
    }
    setStatus({ offline: false });
  }
  const gone = new Set(moved);
  setData((d) => ({
    ...d,
    groups: d.groups.map((x) => (x.id === groupId ? { ...x, categories: clean } : x)),
    transactions: d.transactions.map((t) => (t.groupId === groupId && t.type === "expense" && t.category && gone.has(t.category) ? { ...t, category: OTHER } : t)),
  }));
  void sync();
}

/** Pridá člena. Len s pripojením. Vráti jeho id. */
export async function addMember(groupId: string, name: string): Promise<string> {
  const m: Member = { id: id(), name: cleanText(name).slice(0, LIMITS.member) };
  await online(groupId, "add_member", { p_id: m.id, p_name: m.name });
  setData((d) => ({ ...d, groups: d.groups.map((g) => (g.id === groupId && !g.members.some((x) => x.id === m.id) ? { ...g, members: [...g.members, m] } : g)) }));
  void sync();
  return m.id;
}

/** Premenuje člena. Len s pripojením (migrácia 008). Meno sa zmení všade, lebo transakcie odkazujú na člena cez id. */
export async function renameMember(groupId: string, memberId: string, name: string) {
  const n = cleanText(name).slice(0, LIMITS.member);
  if (!n) return;
  await online(groupId, "rename_member", { p_id: memberId, p_name: n });
  setData((d) => ({
    ...d,
    groups: d.groups.map((g) => (g.id === groupId ? { ...g, members: g.members.map((m) => (m.id === memberId ? { ...m, name: n } : m)) } : g)),
  }));
  void sync();
}

/**
 * Nastaví alebo zmaže (prázdny reťazec) IBAN člena. Len s pripojením (migrácia 011). Zmenu môže urobiť ktokoľvek
 * s odkazom skupiny; server ju zapíše do histórie aktivity spolu s autorom.
 */
export async function setMemberIban(groupId: string, memberId: string, iban: string) {
  const next = normalizeIban(iban) || undefined;
  const g = byId(groupId);
  if (!g || g.members.find((m) => m.id === memberId)?.iban === next) return;
  await online(groupId, "set_member_iban", { p_id: memberId, p_iban: next ?? null, p_author: g.meId ?? null });
  setData((d) => ({
    ...d,
    groups: d.groups.map((x) =>
      x.id === groupId
        ? { ...x, members: x.members.map((m) => (m.id === memberId ? { ...m, iban: next, ibanChangedAt: now(), ibanChangedBy: x.meId } : m)) }
        : x,
    ),
  }));
  void sync();
}

/** Odstráni člena. Len s pripojením. Volajúci musí overiť, že člen má nulový zostatok a žiadne transakcie. */
export async function removeMember(groupId: string, memberId: string) {
  await online(groupId, "remove_member", { p_id: memberId });
  setData((d) => ({
    ...d,
    groups: d.groups.map((g) =>
      g.id === groupId ? { ...g, members: g.members.filter((m) => m.id !== memberId), meId: g.meId === memberId ? undefined : g.meId } : g,
    ),
  }));
  void sync();
}

/** Počet zmien skupiny, ktoré ešte neboli odoslané na server (odstránením skupiny zo zariadenia by sa stratili). */
export const pendingCount = (groupId?: string) => load().outbox.filter((o) => !groupId || o.groupId === groupId).length;

/** Odstráni skupinu z tohto zariadenia (údaje na serveri ostávajú, vrátiť sa dá odkazom). */
export function forgetGroup(groupId: string) {
  const s = load();
  commit({
    ...s,
    data: {
      groups: s.data.groups.filter((g) => g.id !== groupId),
      transactions: s.data.transactions.filter((t) => t.groupId !== groupId),
      events: s.data.events.filter((e) => e.groupId !== groupId),
    },
    outbox: s.outbox.filter((o) => o.groupId !== groupId),
  });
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
  const s = load();
  commit({
    ...s,
    data: { ...s.data, groups: s.data.groups.map((g) => (g.id === groupId ? { ...g, token: data } : g)) },
    // zmeny čakajúce vo fronte musia ísť už s novým odkazom, starý server odmietne
    outbox: s.outbox.map((o) => (o.groupId === groupId ? { ...o, args: { ...o.args, p_token: data } } : o)),
  });
  return data;
}

/* ---------- pozvánky a prenos medzi zariadeniami ---------- */

const NET_ERROR = "Server je nedostupný. Skús to znova s pripojením na internet.";
const codeError = (e: RpcError) =>
  errorKind(e) !== "permanent" ? NET_ERROR
  : /priveľa pokusov/i.test(e.message) ? "Priveľa nesprávnych pokusov. Skús to znova o 15 minút."
  : /could not find the function/i.test(e.message) ? "Server prenos skupín ešte nepodporuje (chýba aktualizácia databázy)."
  : "Kód sa nepodarilo overiť.";

/**
 * Pripojí skupinu (alebo skupiny) podľa toho, čo človek vložil: odkaz na pozvánku alebo prenosový kód.
 * Vráti id pripojených skupín; pri neplatnom vstupe alebo chybe vyhodí chybu so zrozumiteľnou správou.
 */
export async function redeemInvite(input: string): Promise<string[]> {
  const inv = parseInvite(input);
  if (!inv) throw new Error("Toto nevyzerá ako odkaz na pozvánku. Skopíruj celý odkaz zo správy, ktorú ti poslali.");
  let tokens: string[];
  if (inv.kind === "token") tokens = [inv.token];
  else {
    const { data, error } = await call("redeem_transfer", { p_code: inv.code }, 15000);
    if (error) throw new Error(codeError(error));
    const res = data as string[] | null;
    if (!res) throw new Error("Kód neplatí. Platí 15 minút a dá sa použiť len raz, vytvor si nový.");
    if (!res.length) throw new Error("Skupiny z tohto kódu už nie sú dostupné.");
    tokens = res;
  }
  const ids: string[] = [];
  for (const t of tokens) {
    const id = await joinGroup(t);
    if (id) ids.push(id);
  }
  if (!ids.length) throw new Error(inv.kind === "token" ? "Odkaz už neplatí, alebo sa nepodarilo pripojiť k serveru." : NET_ERROR);
  return ids;
}

/** Vytvorí prenosový kód pre všetky skupiny tohto zariadenia (platí 15 minút, dá sa použiť raz). */
export async function createTransfer(): Promise<{ code: string; expiresAt: string }> {
  const tokens = load().data.groups.flatMap((g) => (g.token ? [g.token] : []));
  if (!tokens.length) throw new Error("V tomto zariadení nie je žiadna skupina na prenesenie.");
  const { data, error } = await call("create_transfer", { p_tokens: tokens }, 15000);
  if (error) throw new Error(/žiadne skupiny/i.test(error.message) ? "Skupiny z tohto zariadenia už na serveri nie sú." : codeError(error));
  return data as { code: string; expiresAt: string };
}

type NewTx = Omit<Transaction, "id" | "createdAt" | "updatedAt" | "createdBy" | "updatedBy" | "pending">;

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

const cleanTx = (input: NewTx): NewTx => ({ ...input, title: cleanText(input.title).slice(0, LIMITS.title), note: cleanText(input.note ?? "").slice(0, LIMITS.note) || undefined });
const TX_LABEL = { expense: "Výdavok", transfer: "Prevod", withdrawal: "Výber hotovosti" } as const;
const txLabel = (tx: Transaction, g?: Group) => `${TX_LABEL[tx.type] ?? "Transakcia"} „${tx.title}“ · ${money(tx.amount, g?.currency ?? "EUR")}`;

/**
 * Pridá nový výdavok alebo prevod. Funguje aj bez pripojenia: zapíše sa hneď do zariadenia a na server
 * sa odošle cez frontu. Kým nie je odoslaný, má príznak `pending`. Vráti id transakcie.
 */
export function saveTransaction(input: NewTx): string {
  const t = cleanTx(input);
  const g = byId(t.groupId);
  const author = g?.meId;
  const tx: Transaction = { ...t, id: id(), createdBy: author, updatedBy: author, createdAt: now(), updatedAt: now(), ...(g?.token ? { pending: true } : {}) };
  setData((d) => ({ ...d, transactions: [...d.transactions, tx] }));
  enqueue(t.groupId, "save_transaction", { p_tx: txPayload(tx), p_author: author ?? null }, txLabel(tx, g));
  return tx.id;
}

/**
 * Upraví existujúcu transakciu. Len s pripojením: lokálne sa zapíše až po potvrdení servera.
 * Výnimka je vlastný výdavok, ktorý ešte čaká na odoslanie: nikto iný ho nemá, preto sa dá upraviť aj offline.
 */
export async function updateTransaction(txId: string, input: NewTx): Promise<void> {
  const existing = load().data.transactions.find((x) => x.id === txId);
  if (!existing) throw new Error("Táto transakcia už neexistuje.");
  const g = byId(existing.groupId);
  const author = g?.meId;
  const tx: Transaction = { ...existing, ...cleanTx(input), id: existing.id, groupId: existing.groupId, updatedBy: author, updatedAt: now() };
  const put = (d: Data): Data => ({ ...d, transactions: d.transactions.some((x) => x.id === tx.id) ? d.transactions.map((x) => (x.id === tx.id ? tx : x)) : [...d.transactions, tx] });
  if (existing.pending) {
    // staršia čakajúca verzia sa vo fronte nahradí novou (odstraňuje sa podľa id, takže to neprekáža ani práve odosielanej)
    const s = load();
    commit({ ...s, data: put(s.data), outbox: s.outbox.filter((o) => !isSaveOf(tx.id)(o)) });
    enqueue(tx.groupId, "save_transaction", { p_tx: txPayload(tx), p_author: author ?? null }, txLabel(tx, g));
    return;
  }
  await online(tx.groupId, "save_transaction", { p_tx: txPayload(tx), p_author: author ?? null });
  setData(put);
  void sync();
}

/** Zmaže transakciu. Len s pripojením, okrem vlastného výdavku, ktorý ešte čaká na odoslanie. */
export async function deleteTransaction(txId: string): Promise<void> {
  const tx = load().data.transactions.find((t) => t.id === txId);
  if (!tx) return;
  const args = { p_id: txId, p_author: byId(tx.groupId)?.meId ?? null };
  const drop = (d: Data): Data => ({ ...d, transactions: d.transactions.filter((t) => t.id !== txId) });
  if (tx.pending) {
    const s = load();
    commit({ ...s, data: drop(s.data), outbox: s.outbox.filter((o) => !isSaveOf(txId)(o)) });
    // výdavok sa mohol práve odosielať a na serveri už byť: pošleme aj zmazanie (ak tam nie je, nič sa nestane)
    enqueue(tx.groupId, "delete_transaction", args, `Zmazanie „${tx.title}“`);
    return;
  }
  await online(tx.groupId, "delete_transaction", args);
  setData(drop);
  void sync();
}

/** Vymaže všetky lokálne dáta tohto zariadenia (na serveri nič nemení). */
export function resetAll() {
  commit({ data: emptyData, outbox: [], failed: [] });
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
