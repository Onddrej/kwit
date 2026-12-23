"use client";

import { useSyncExternalStore } from "react";

/** Vlastné poradie skupín (id v poradí). Pamätá sa len v tomto zariadení, ostatným členom sa nič nemení. */
const KEY = "kwit:groupOrder";
const none: string[] = [];
const subs = new Set<() => void>();
let current: string[] | null = null;

function load(): string[] {
  if (current) return current;
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    current = Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : none;
  } catch {
    current = none;
  }
  return current;
}

export function saveGroupOrder(ids: string[]) {
  current = ids;
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    /* bez úložiska poradie platí len do zatvorenia appky */
  }
  subs.forEach((f) => f());
}

export function useGroupOrder(): string[] {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    load,
    () => none,
  );
}

/** Zoradí skupiny podľa uloženého poradia; tie, ktoré v ňom ešte nie sú (nové), idú na koniec v pôvodnom poradí. */
export function sortGroups<T extends { id: string }>(groups: T[], order: string[]): T[] {
  const pos = new Map(order.map((id, i) => [id, i]));
  return [...groups].sort((a, b) => (pos.get(a.id) ?? order.length) - (pos.get(b.id) ?? order.length));
}

/**
 * Presunie skupinu na miesto inej viditeľnej skupiny. `all` sú všetky id v aktuálnom poradí, `visible` tie, ktoré
 * používateľ vidí: skryté (archív) ostanú na svojich miestach, aby sa po obnovení vrátili tam, kde boli.
 */
export function moveGroup(all: string[], visible: string[], from: number, to: number): string[] {
  const next = [...visible];
  next.splice(to, 0, ...next.splice(from, 1));
  const shown = new Set(visible);
  let i = 0;
  return all.map((id) => (shown.has(id) ? next[i++] : id));
}
