"use client";

import { Fragment, useLayoutEffect, useSyncExternalStore, type ReactNode } from "react";
import { currentLang, setLang, subscribeLang, type Lang } from "@/lib/i18n";
import { isLanding } from "@/lib/landing";

/**
 * Zosúladí texty s jazykom, ktorý v <head> vybral `LANG_SCRIPT`. Prvé vykreslenie musí sedieť so serverom, preto je
 * slovenské; ešte pred zobrazením sa prepne jazyk a zmena kľúča pripojí obsah nanovo. Produktové stránky majú jazyk
 * daný adresou a texty appky nepoužívajú.
 */
export function LangGate({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore<Lang>(subscribeLang, currentLang, () => "sk");
  useLayoutEffect(() => {
    if (document.documentElement.lang === "en" && !isLanding(window.location.pathname)) setLang("en");
  }, []);
  useLayoutEffect(() => {
    if (lang === currentLang()) document.documentElement.removeAttribute("data-wait");
  }, [lang]);
  return <Fragment key={lang}>{children}</Fragment>;
}
