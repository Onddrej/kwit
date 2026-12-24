"use client";

import { useSyncExternalStore } from "react";
import { appStorage, isDemo } from "./demo";
import { afterPull, ORDER_LIMIT, parseOrder, type OrderState } from "./groupOrder";
import { supabase } from "./supabase";

/**
 * Poradie skupín sa pamätá v zariadení a prihlásenému používateľovi aj v účte, aby bolo rovnaké na mobile
 * aj na počítači. Ostatným členom skupín sa nič nemení. Bez pripojenia (alebo bez migrácie 015) platí
 * poradie v zariadení a do účtu sa pošle neskôr.
 */
const KEY = "kwit:groupOrder";
const PULL_EVERY = 60_000;
const none: string[] = [];
const subs = new Set<() => void>();
let state: OrderState | null = null;
let held = false;
let running = false;
let again = false;
let lastTry = 0;
let pushTimer: ReturnType<typeof setTimeout> | undefined;

const read = () => {
  try {
    return appStorage.getItem(KEY);
  } catch {
    return null;
  }
};
const load = (): OrderState => (state ??= parseOrder(read()));

function store(next: OrderState) {
  const prev = load();
  // rovnaké poradie nechá pôvodné pole, aby sa obrazovka zbytočne neprekresľovala
  state = prev.ids.join() === next.ids.join() ? { ...next, ids: prev.ids } : next;
  try {
    appStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* bez úložiska poradie platí len do zatvorenia appky */
  }
  subs.forEach((f) => f());
}

function onStorage(e: StorageEvent) {
  if (e.key !== KEY) return;
  state = null;
  subs.forEach((f) => f());
}

export function useGroupOrder(): string[] {
  return useSyncExternalStore(
    (cb) => {
      if (!subs.size) window.addEventListener("storage", onStorage);
      subs.add(cb);
      return () => {
        subs.delete(cb);
        if (!subs.size) window.removeEventListener("storage", onStorage);
      };
    },
    () => load().ids,
    () => none,
  );
}

/** Uloží nové poradie a o chvíľu ho pošle do účtu (viac presunov za sebou sa pošle naraz). */
export function saveGroupOrder(ids: string[]) {
  store({ ...load(), ids: ids.slice(0, ORDER_LIMIT), dirty: true });
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => void syncGroupOrder(true), 800);
}

/** Kým používateľ skupiny presúva, poradie z iného zariadenia sa nenačíta, aby mu neposkočili pod prstom. */
export function holdGroupOrder(on: boolean) {
  held = on;
}

async function rpc(fn: string, args?: Record<string, unknown>): Promise<{ data: unknown; ok: boolean }> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 15000);
  try {
    const { data, error } = await supabase.rpc(fn, args).abortSignal(abort.signal);
    return { data, ok: !error };
  } catch {
    return { data: null, ok: false };
  } finally {
    clearTimeout(timer);
  }
}

async function run() {
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user.id;
  if (!user) return;
  if (!(load().dirty && load().user === user)) {
    if (held) return;
    const before = load();
    const res = await rpc("get_group_order");
    // medzitým používateľ poradie zmenil alebo začal presúvať: načíta sa nabudúce
    if (!res.ok || load() !== before || held) return;
    store(afterPull(before, user, Array.isArray(res.data) ? (res.data as string[]) : null));
  }
  const sent = load();
  if (!sent.dirty) return;
  const res = await rpc("set_group_order", { p_ids: sent.ids });
  if (res.ok && load() === sent) store({ ...sent, dirty: false });
}

/** Zosynchronizuje poradie s účtom. Bez `now` najviac raz za minútu. */
export async function syncGroupOrder(now = false) {
  if (isDemo() || (!now && Date.now() - lastTry < PULL_EVERY)) return;
  if (running) {
    again ||= now;
    return;
  }
  running = true;
  lastTry = Date.now();
  try {
    await run();
  } catch {
    /* poradie je len pohodlie: chyba nesmie zastaviť synchronizáciu skupín */
  } finally {
    running = false;
  }
  if (again) {
    again = false;
    await syncGroupOrder(true);
  }
}
