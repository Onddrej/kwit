"use client";

import { useState } from "react";
import { Icon } from "./icons";
import { IbanField, ibanState } from "./IbanField";
import "./iban.css";
import { fmt, unit } from "@/lib/format";
import { S } from "@/lib/i18n";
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
      setProblem(e instanceof Error ? e.message : S.iban.saveFailed);
      setBusy(false);
    }
  };

  return (
    <div className="card ib-nudge">
      <div className="ti"><Icon name="bank" size={18} /></div>
      <div className="grow" style={{ minWidth: 0 }}>
        <b>{S.iban.nudgeTitle}</b>
        <p className="mu">{S.iban.nudgeText(`${fmt(owed)} ${unit(group.currency)}`)}</p>
        {open ? (
          <form onSubmit={(e) => { e.preventDefault(); void submit(); }}>
            <IbanField id="nudge-iban" label={S.iban.yours} value={iban} onChange={(v) => { setIban(v); setProblem(""); }} hint={saved ? S.iban.prefilled : undefined} />
            <label className="ib-check"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />{S.iban.remember}</label>
            {problem && <div className="banner warn" style={{ marginTop: 8 }} role="alert"><Icon name="alert" size={16} /> {problem}</div>}
            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              <button type="button" className="btn sm soft" onClick={() => setOpen(false)}>{S.iban.later}</button>
              <button type="submit" className="btn sm" disabled={!st.value || busy}>{busy ? S.saving : S.iban.save}</button>
            </div>
          </form>
        ) : (
          <button type="button" className="btn sm xs" onClick={() => setOpen(true)}>{saved ? S.iban.addSaved : S.iban.add}</button>
        )}
      </div>
    </div>
  );
}
