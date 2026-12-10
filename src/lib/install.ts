"use client";

import { useSyncExternalStore } from "react";

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferred: InstallEvent | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/** Zachytí udalosť prehliadača, aby sa inštalácia dala spustiť našim tlačidlom. Volá sa raz pri štarte appky. */
export function initInstall(): () => void {
  const onPrompt = (e: Event) => {
    e.preventDefault();
    deferred = e as InstallEvent;
    emit();
  };
  const onInstalled = () => {
    deferred = null;
    emit();
  };
  window.addEventListener("beforeinstallprompt", onPrompt);
  window.addEventListener("appinstalled", onInstalled);
  return () => {
    window.removeEventListener("beforeinstallprompt", onPrompt);
    window.removeEventListener("appinstalled", onInstalled);
  };
}

/** Vyvolá natívne okno inštalácie. Vráti true, ak ju používateľ potvrdil. */
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  const e = deferred;
  deferred = null;
  emit();
  await e.prompt();
  return (await e.userChoice).outcome === "accepted";
}

/** True, ak prehliadač vie spustiť inštaláciu jedným klikom (Chrome, Edge, Android). */
export function useCanInstall(): boolean {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => deferred !== null,
    () => false,
  );
}

export type Platform = "ios" | "android" | "desktop";

export function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/.test(ua)) return "android";
  return "desktop";
}

export function isStandalone(): boolean {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/* ---------- výzva na inštaláciu na domovskej obrazovke ---------- */

const LATER_KEY = "kwit:install-later";
const LATER_MS = 30 * 24 * 60 * 60 * 1000;
const laterSubs = new Set<() => void>();

function hiddenNow(): boolean {
  try {
    const until = Number(localStorage.getItem(LATER_KEY));
    return Number.isFinite(until) && Date.now() < until;
  } catch {
    return false;
  }
}

/** Skryje výzvu „Kwit ako aplikácia“ na 30 dní (Teraz nie, alebo inštalácia je vybavená). */
export function hideInstallNudge() {
  try {
    localStorage.setItem(LATER_KEY, String(Date.now() + LATER_MS));
  } catch {
    /* súkromné okno: výzva sa skryje len do zatvorenia stránky */
  }
  laterSubs.forEach((f) => f());
}

/** True, kým má byť výzva na inštaláciu skrytá. Na serveri true, aby pri načítaní nebliklo. */
export function useInstallNudgeHidden(): boolean {
  return useSyncExternalStore(
    (cb) => {
      laterSubs.add(cb);
      return () => laterSubs.delete(cb);
    },
    hiddenNow,
    () => true,
  );
}
