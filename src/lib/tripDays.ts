"use client";

import { useSyncExternalStore } from "react";

/** Počet dní výletu zadaný ručne, pamätá sa v zariadení pre každú skupinu zvlášť. */
const KEY = "kwit:tripDays";
const EMPTY: Record<string, number> = {};
const subs = new Set<() => void>();
let cache: Record<string, number> | null = null;

function read(): Record<string, number> {
  if (cache) return cache;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    cache = v && typeof v === "object" ? v : {};
  } catch {
    cache = {};
  }
  return cache!;
}

export function setTripDays(groupId: string, days: number) {
  cache = { ...read(), [groupId]: Math.min(999, Math.max(1, Math.round(days))) };
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    // úložisko nemusí byť dostupné
  }
  subs.forEach((f) => f());
}

/** Ručne zadané počty dní podľa id skupiny (prázdne, kým ich používateľ nezadá). */
export function useTripDaysMap(): Record<string, number> {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    read,
    () => EMPTY,
  );
}
