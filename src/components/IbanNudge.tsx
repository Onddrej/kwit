"use client";

import { useState } from "react";
import { Icon } from "./icons";
import { IbanField, ibanState } from "./IbanField";
import "./iban.css";
import { fmt, unit } from "@/lib/format";
import { formatIban } from "@/lib/iban";
import { getSavedIban, saveIban } from "@/lib/savedIban";
import { setMemberIban } from "@/lib/store";
import type { Cents, Group } from "@/lib/types";

/**
 * Výzva „Pridaj svoj IBAN“ v pohľade Iba moje, keď mi ostatní dlhujú a IBAN v skupine nemám.
 * Ak je IBAN zapamätaný v telefóne z inej skupiny, ponúkne sa predvyplnený.
 */
export function IbanNudge({ group, owed }: { group: Group; owed: Cents }) {
  const [open, setOpen] = useState(false);
  const [saved] = useState(() => getSavedIban());
  const [iban, setIban] = useState(saved ? formatIban(saved) : "");
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const st = ibanState(iban);

  const submit = async () => {
    if (!st.value) return;
    setBusy(true);
    setProblem("");
    try {
      await setMemberIban(group.id, group.meId!, st.value);
      saveIban(remember ? st.value : null);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "IBAN sa nepodarilo uložiť.");
      setBusy(false);
    }
  };

  return (
    <div className="card ib-nudge">
      <div className="ti"><Icon name="bank" size={18} /></div>
      <div className="grow" style={{ minWidth: 0 }}>
        <b>Pridaj svoj IBAN</b>
        <p className="mu small">Ostatní ti dlhujú {fmt(owed)} {unit(group.currency)}. S IBAN-om ti peniaze pošlú bez pýtania, číslo si skopírujú pri platbe.</p>
        {open ? (
          <form onSubmit={(e) => { e.preventDefault(); void submit(); }}>
            <IbanField id="nudge-iban" label="Tvoj IBAN" value={iban} onChange={(v) => { setIban(v); setProblem(""); }} hint={saved ? "Predvyplnený z inej skupiny v tomto telefóne." : undefined} />
            <label className="ib-check"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />Použiť aj v ďalších skupinách v tomto telefóne</label>
            {problem && <div className="banner warn" style={{ marginTop: 8 }} role="alert"><Icon name="alert" size={16} /> {problem}</div>}
            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              <button type="button" className="btn sm soft" onClick={() => setOpen(false)}>Neskôr</button>
              <button type="submit" className="btn sm" disabled={!st.value || busy}>{busy ? "Ukladám…" : "Uložiť IBAN"}</button>
            </div>
          </form>
        ) : (
          <button type="button" className="btn sm" onClick={() => setOpen(true)}>{saved ? "Pridať uložený IBAN" : "Pridať IBAN"}</button>
        )}
      </div>
    </div>
  );
}
