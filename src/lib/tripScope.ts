"use client";

import { useSyncExternalStore } from "react";
import { appStorage } from "./demo";

/** Čie výdavky sa vo Výletoch zobrazujú: moje (môj podiel) alebo celej skupiny. Pamätá sa v zariadení. */
export type TripScope = "mine" | "all";

const KEY = "kwit:tripScope";
const subs = new Set<() => void>();
let current: TripScope = "mine";
let loaded = false;

function load() {
  if (loaded) return;
  loaded = true;
  try {
    const v = appStorage.getItem(KEY);
    if (v === "mine" || v === "all") current = v;
  } catch {
    // úložisko nemusí byť dostupné
  }
}

export function setTripScope(s: TripScope) {
  current = s;
  try {
    appStorage.setItem(KEY, s);
  } catch {
    // ignorujeme
  }
  subs.forEach((f) => f());
}

export function useTripScope(): TripScope {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => {
      load();
      return current;
    },
    () => "mine",
  );
}
