"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/icons";
import { Header } from "@/components/ui";
import { pasteText } from "@/lib/clipboard";
import { plural } from "@/lib/format";
import { isStandalone } from "@/lib/install";
import { parseInvite } from "@/lib/invite";
import { redeemInvite } from "@/lib/store";

const noop = () => () => {};

/** Pripojenie skupiny v appke: vloží sa odkaz, kód skupiny alebo prenosový kód z iného zariadenia. */
export default function JoinByCode() {
  const router = useRouter();
  const standalone = useSyncExternalStore(noop, isStandalone, () => false);
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [joined, setJoined] = useState(0);
  const canPaste = useSyncExternalStore(noop, () => !!navigator.clipboard?.readText, () => false);

  const submit = async (input = value) => {
    setError("");
    setBusy(true);
    try {
      const ids = await redeemInvite(input);
      if (ids.length === 1) router.replace(`/groups/${ids[0]}`);
      else {
        setJoined(ids.length);
        setTimeout(() => router.replace("/"), 1200);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Nepodarilo sa pripojiť.");
      setBusy(false);
    }
  };

  const paste = async () => {
    const t = await pasteText();
    if (!t) return setError("Schránku sa nepodarilo prečítať. Vlož odkaz alebo kód do políčka ručne.");
    setValue(t.trim());
    if (parseInvite(t)) void submit(t);
  };

  return (
    <main className="screen form">
      <Header back="/" title="Pripojiť sa ku skupine" />
      <p className="mu" style={{ margin: "4px 4px 12px" }}>
        Vlož odkaz na skupinu, ktorý ti poslal správca, alebo zadaj 8-miestny kód. Kód skupiny nájdeš v jej nastaveniach v časti Zdieľanie.
      </p>

      <form onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <div className="card">
          <div className="field">
            <label htmlFor="j-code">Odkaz alebo kód</label>
            <input
              id="j-code"
              value={value}
              onChange={(e) => { setValue(e.target.value); setError(""); }}
              placeholder="K7F3-9QXM"
              autoComplete="off"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              autoFocus
            />
          </div>
        </div>
        {error && <div className="banner warn" style={{ marginTop: 10 }} role="alert"><Icon name="alert" size={16} /> {error}</div>}
        {joined > 0 && <div className="banner ok" style={{ marginTop: 10 }} role="status"><Icon name="check" size={16} /> Pripojené: {plural(joined, "skupina", "skupiny", "skupín")}.</div>}
        <button className="btn block lg" type="submit" style={{ marginTop: 12 }} disabled={busy || !value.trim()}>
          {busy ? "Pripájam…" : "Pripojiť"}
        </button>
        {canPaste && (
          <button className="btn soft block" type="button" style={{ marginTop: 8 }} disabled={busy} onClick={() => void paste()}>
            Vložiť zo schránky
          </button>
        )}
      </form>

      <div className="card" style={{ padding: 14, marginTop: 18 }}>
        <b>{standalone ? "Skupiny máš v prehliadači?" : "Skupiny máš v inom zariadení?"}</b>
        <p className="mu small" style={{ marginTop: 4 }}>
          {standalone
            ? "Nainštalovaná appka má vlastné úložisko, preto v nej skupiny z prehliadača nevidíš. Otvor Kwit v prehliadači, choď do Profilu a ťukni na Preniesť skupiny. Dostaneš jeden kód pre všetky skupiny a ten zadaj sem."
            : "V zariadení, kde skupiny máš, otvor Profil a ťukni na Preniesť skupiny. Dostaneš jeden kód pre všetky skupiny a ten zadaj sem."}
        </p>
      </div>
    </main>
  );
}
