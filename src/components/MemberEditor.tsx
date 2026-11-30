"use client";

import { useState } from "react";
import { Icon } from "./icons";
import { Avatar } from "./ui";
import { memberColor } from "@/lib/colors";
import { fmtSigned, plural, unit } from "@/lib/format";
import { cleanText, LIMITS, memberNameProblem } from "@/lib/limits";
import { removeMember, renameMember, setMe, setMemberIban } from "@/lib/store";
import { formatIban } from "@/lib/iban";
import { IbanField, ibanState } from "./IbanField";
import type { Group, Member } from "@/lib/types";

/**
 * Okno „Upraviť člena“ (ceruzka v záložke Členovia): zmena mena, prepnutie „to som ja“ a odstránenie.
 * Ak člena odstrániť nejde, namiesto tlačidla je vysvetlenie prečo. `txCount` je počet transakcií, v ktorých člen je.
 */
export function MemberEditor({ group, member, balance, txCount, onClose }: { group: Group; member: Member; balance: number; txCount: number; onClose: () => void }) {
  const [name, setName] = useState(member.name);
  const [iban, setIban] = useState(member.iban ? formatIban(member.iban) : "");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState<"" | "save" | "remove">("");
  const isMe = group.meId === member.id;
  const blocked =
    balance !== 0
      ? `Má nevyrovnaný zostatok ${fmtSigned(balance)} ${unit(group.currency)}. Najprv sa treba vyrovnať.`
      : txCount > 0
        ? `Je súčasťou ${plural(txCount, "transakcie", "transakcií", "transakcií")}. Odstrániť sa dá len člen bez transakcií.`
        : "";

  /** Zmeny členov idú len s pripojením; pri neúspechu ostane okno otvorené s vysvetlením. */
  const run = async (kind: "save" | "remove", action: () => Promise<void>, fallback: string) => {
    setBusy(kind);
    try {
      await action();
      onClose();
    } catch (e) {
      setProblem(e instanceof Error ? e.message : fallback);
      setBusy("");
    }
  };

  const save = () => {
    const nameChanged = cleanText(name) !== member.name;
    const ib = ibanState(iban);
    if (!ib.valid) return setProblem("IBAN nie je platný. Oprav ho alebo pole vymaž.");
    const ibanChanged = ib.value !== (member.iban ?? "");
    if (!nameChanged && !ibanChanged) return onClose();
    const p = nameChanged ? memberNameProblem(name, group.members.filter((m) => m.id !== member.id).map((m) => m.name)) : "";
    setProblem(p);
    if (p) return;
    void run(
      "save",
      async () => {
        if (nameChanged) await renameMember(group.id, member.id, name);
        if (ibanChanged) await setMemberIban(group.id, member.id, ib.value);
      },
      "Zmenu sa nepodarilo uložiť.",
    );
  };

  return (
    <div className="sheet-back" role="dialog" aria-modal="true" aria-label="Upraviť člena">
      <form className="sheet" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
          <Avatar name={member.name} color={memberColor(group, member.id)} />
          <h2 className="big" style={{ fontSize: 20 }}>Upraviť člena</h2>
        </div>

        <div className="field me-box">
          <label htmlFor="me-name">Meno</label>
          <input id="me-name" value={name} maxLength={LIMITS.member} onChange={(e) => { setName(e.target.value); setProblem(""); }} enterKeyHint="done" aria-invalid={!!problem} />
        </div>
        <p className="mu small" style={{ margin: "6px 4px 0" }}>Zmena mena sa prejaví vo všetkých transakciách.</p>

        <div style={{ marginTop: 12 }}>
          <IbanField id="me-iban" label="IBAN na prijímanie platieb" value={iban} onChange={(v) => { setIban(v); setProblem(""); }} hint="Nepovinné. Uvidia ho tí, čo mu majú poslať peniaze. Zmena sa zapíše do histórie." />
        </div>

        {group.meId &&
          (isMe ? (
            <div className="me-box me-who"><span>Toto si ty</span><Icon name="check" size={18} /></div>
          ) : (
            <button type="button" className="me-box me-who" onClick={() => setMe(group.id, member.id)}>
              <span>Nie si to ty? Prepnúť na tohto člena</span><b>Prepnúť</b>
            </button>
          ))}

        {blocked ? (
          <div className="me-no">
            <Icon name="lock" size={18} />
            <div><b>Člena nemožno odstrániť</b>{blocked}</div>
          </div>
        ) : (
          <button type="button" className="btn red block" style={{ marginTop: 14 }} disabled={!!busy} onClick={() => void run("remove", () => removeMember(group.id, member.id), "Člena sa nepodarilo odstrániť.")}>
            {busy === "remove" ? "Odstraňujem…" : "Odstrániť člena"}
          </button>
        )}

        {problem && <div className="banner warn" style={{ marginTop: 10 }} role="alert"><Icon name="alert" size={16} /> {problem}</div>}

        <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
          <button type="button" className="btn soft" style={{ flex: 1 }} onClick={onClose}>Zrušiť</button>
          <button type="submit" className="btn" style={{ flex: 2 }} disabled={!name.trim() || !ibanState(iban).valid || !!busy}>{busy === "save" ? "Ukladám…" : "Uložiť"}</button>
        </div>
      </form>
    </div>
  );
}
