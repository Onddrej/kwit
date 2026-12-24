"use client";

import { createContext, useContext, useEffect, useEffectEvent, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { pick, type Lang } from "@/lib/landing";
import { runMotion } from "./runMotion";

const REDUCED = "(prefers-reduced-motion: reduce)";
const onReduced = (cb: () => void) => {
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

const Motion = createContext({ calm: false, still: false, toggle: () => {} });

/** Obal stránky: spúšťa animácie a rešpektuje tlačidlo na ich zastavenie aj nastavenie systému. */
export function MotionRoot({ lang, children }: { lang: Lang; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [still, setStill] = useState(false);
  const reduced = useSyncExternalStore(onReduced, () => window.matchMedia(REDUCED).matches, () => false);
  const calm = still || reduced;
  useEffect(() => (calm || !root.current ? undefined : runMotion(root.current)), [calm]);
  return (
    <Motion value={{ calm, still, toggle: () => setStill(!still) }}>
      <div className="lp" lang={lang} ref={root} data-still={still}>
        {children}
      </div>
    </Motion>
  );
}

export function MotionToggle({ lang }: { lang: Lang }) {
  const { still, toggle } = useContext(Motion);
  const t = pick(lang);
  return (
    <button type="button" className="lp-still" onClick={toggle}>
      {still ? t("Spustiť animácie", "Play animations") : t("Zastaviť animácie", "Stop animations")}
    </button>
  );
}

/** Ukážka sa sama prepína, kým je na obrazovke a kým ju návštevník neprevezme (`take`). */
export function useAutoplay<E extends HTMLElement>(step: () => void, ms = 4500) {
  const ref = useRef<E>(null);
  const { calm } = useContext(Motion);
  const [taken, setTaken] = useState(false);
  const onStep = useEffectEvent(step);
  useEffect(() => {
    const el = ref.current;
    if (calm || taken || !el) return;
    let id = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        clearInterval(id);
        if (e.isIntersecting) id = window.setInterval(() => { if (!document.hidden) onStep(); }, ms);
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      clearInterval(id);
    };
  }, [calm, taken, ms]);
  // čítačka obrazovky oznamuje len zmeny, ktoré spôsobil návštevník
  return { ref, take: () => setTaken(true), live: taken ? ("polite" as const) : ("off" as const) };
}

/** Suma, ktorá pri zmene poskočí. */
export function Bump({ children, className = "" }: { children: string; className?: string }) {
  const ref = useRef<HTMLElement>(null);
  const was = useRef(children);
  const { calm } = useContext(Motion);
  useEffect(() => {
    if (was.current === children) return;
    was.current = children;
    if (!calm) ref.current?.animate([{ transform: "none" }, { transform: "scale(1.22)", color: "var(--ac)", offset: 0.35 }, { transform: "none" }], { duration: 520, easing: "cubic-bezier(.3,1.5,.5,1)" });
  }, [children, calm]);
  return <b ref={ref} className={`lp-bump ${className}`}>{children}</b>;
}
