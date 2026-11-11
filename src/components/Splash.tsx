"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { isStandalone } from "@/lib/install";
import { LogoMark } from "./Logo";

let played = false;
const noop = () => () => {};

/**
 * Animácia sa prehrá raz za spustenie appky. Pamätá sa v sessionStorage, ktoré prežije opätovné načítanie stránky
 * (offline sa prepnutie obrazovky môže zmeniť na úplné načítanie), ale zmizne so zatvorením appky.
 */
const KEY = "kwit:splash";
const wasPlayed = () => {
  if (played) return true;
  try {
    return sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};
const markPlayed = () => {
  played = true;
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {
    /* bez úložiska sa animácia môže zopakovať */
  }
};

/** Krátka úvodná obrazovka s logom, len keď sa appka spustí z plochy telefónu (nainštalovaná PWA). */
export function Splash() {
  const standalone = useSyncExternalStore(noop, () => isStandalone() && !wasPlayed(), () => false);
  const [out, setOut] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    if (!standalone) return;
    const a = setTimeout(() => setOut(true), 1500);
    const b = setTimeout(() => {
      markPlayed();
      setGone(true);
    }, 1850);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [standalone]);

  if (!standalone || gone) return null;
  return (
    <div className={`splash${out ? " out" : ""}`} role="presentation">
      <LogoMark anim="splash" size={110} />
      <b>kwit</b>
    </div>
  );
}
