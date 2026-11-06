"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { isStandalone } from "@/lib/install";
import { LogoMark } from "./Logo";

let played = false;
const noop = () => () => {};

/** Krátka úvodná obrazovka s logom, len keď sa appka spustí z plochy telefónu (nainštalovaná PWA). */
export function Splash() {
  const standalone = useSyncExternalStore(noop, () => isStandalone() && !played, () => false);
  const [out, setOut] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    if (!standalone) return;
    const a = setTimeout(() => setOut(true), 1500);
    const b = setTimeout(() => {
      played = true;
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
