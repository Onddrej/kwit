"use client";

import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { demoStored, exitDemo, isDemo, leavesDemo } from "@/lib/demo";
import { S } from "@/lib/i18n";

const noop = () => () => {};
/** Je appka v ukážke? Pri vykreslení na serveri a pred načítaním v prehliadači je to vždy false. */
export const useDemo = () => useSyncExternalStore(noop, isDemo, () => false);

/** Pásik hore na každej obrazovke ukážky s tlačidlom, ktoré vráti používateľa k jeho skupinám. */
export function DemoBar() {
  const demo = useDemo();
  const path = usePathname();

  // pozvánka a nová skupina patria k skutočným dátam: ukážka sa skončí a obrazovka sa načíta znova
  useEffect(() => {
    if (demo && leavesDemo(path)) exitDemo(path);
  }, [demo, path]);

  // tlačidlo Späť môže vrátiť stránku z pamäte prehliadača v režime, ktorý už neplatí
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted && demoStored() !== isDemo()) window.location.reload();
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  if (!demo) return null;
  return (
    <div className="demobar" role="region" aria-label={S.demo.title}>
      <span><b>{S.demo.bar}</b> {S.demo.barText}</span>
      <button type="button" onClick={() => exitDemo()}>{S.demo.end}</button>
    </div>
  );
}
