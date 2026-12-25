"use client";

import { useEffect, useRef } from "react";
import { useDemo } from "./DemoBar";
import { currentLang, S, saveLang, setLang, type Lang } from "@/lib/i18n";
import { startDemo } from "@/lib/store";

/** Každý jazyk je napísaný sám v sebe, aby si ho našiel aj ten, kto druhému nerozumie. */
const LANGS: readonly [Lang, string][] = [["sk", "Slovenčina"], ["en", "English"]];
/** Zmena jazyka pripojí celú appku nanovo, fokus sa preto vráti na tlačidlo až po nej. */
let refocus = false;

function change(next: Lang, demo: boolean) {
  if (next === currentLang()) return;
  saveLang(next);
  refocus = true;
  setLang(next);
  // ukážkové skupiny sú napísané v jazyku appky, preto sa ukážka načíta odznova
  if (demo) startDemo();
}

/** Voľba jazyka appky. Platí len v tomto zariadení, ostatným členom skupín sa nič nemení. */
export function LanguageSwitch() {
  const demo = useDemo();
  const now = currentLang();
  const picked = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (refocus) picked.current?.focus({ preventScroll: true });
    refocus = false;
  }, []);

  return (
    <div className="card" style={{ padding: 16, marginTop: 12 }}>
      <b id="lang-h">{S.profile.language}</b>
      <div className="seg" role="group" aria-labelledby="lang-h" style={{ marginTop: 10 }}>
        {LANGS.map(([l, label]) => (
          <button key={l} ref={l === now ? picked : undefined} type="button" lang={l} aria-pressed={l === now} className={l === now ? "on" : ""} onClick={() => change(l, demo)}>{label}</button>
        ))}
      </div>
    </div>
  );
}
