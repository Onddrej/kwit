"use client";

import { useRef, useState } from "react";
import { Icon } from "./icons";
import { Popover } from "./Popover";
import { Avatar } from "./ui";
import { memberColor } from "@/lib/colors";
import { fmt, parseCents, unit as unitOf } from "@/lib/format";
import { fold } from "@/lib/recentGroups";
import type { Group, Share, SplitMode } from "@/lib/types";

export const MODES: [SplitMode, string][] = [["equal", "Rovnomerne"], ["exact", "Sumy"], ["percent", "%"], ["weight", "Váhy"]];

/** Prekrývajúce sa avatary (max. 5 a počet ostatných). */
export function AvatarStack({ group, ids }: { group: Group; ids: string[] }) {
  const show = ids.slice(0, 5);
  return (
    <div className="avstack" aria-hidden="true">
      {show.map((id) => <Avatar key={id} small name={group.members.find((m) => m.id === id)?.name ?? "?"} color={memberColor(group, id)} />)}
      {ids.length > 5 && <div className="av sm more">+{ids.length - 5}</div>}
    </div>
  );
}

function useAnchor() {
  const btn = useRef<HTMLButtonElement>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);
  return { btn, rect, open: () => setRect(btn.current?.getBoundingClientRect() ?? null), close: () => setRect(null) };
}

function Search({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <input className="am-q" placeholder="Hľadať člena" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Hľadať člena" autoComplete="off" />;
}

/** Výber platiteľa: jeden riadok, zoznam s hľadaním, voliteľne viac platiteľov. */
export function PayerPicker({ group, selected, onSet, onToggle }: { group: Group; selected: string[]; onSet: (id: string) => void; onToggle: (id: string) => void }) {
  const { btn, rect, open, close: closeAnchor } = useAnchor();
  const [multi, setMulti] = useState(false);
  const [q, setQ] = useState("");
  const members = group.members;
  const nameOf = (id: string) => members.find((m) => m.id === id)?.name ?? "?";
  const one = selected.length === 1;
  const shown = members.filter((m) => !q.trim() || fold(m.name).includes(fold(q.trim())));
  const close = () => { closeAnchor(); setQ(""); };

  return (
    <>
      <button ref={btn} type="button" className="pick" aria-haspopup="dialog" aria-expanded={rect !== null} onClick={open}>
        {one ? <Avatar name={nameOf(selected[0])} color={memberColor(group, selected[0])} /> : <AvatarStack group={group} ids={selected} />}
        <span className="pick-tx">
          <b>{one ? `${nameOf(selected[0])}${selected[0] === group.meId ? " (ty)" : ""}` : `${selected.length} platiteľov`}</b>
          <small className="ellip">{one ? "Platil" : selected.map(nameOf).join(", ")}</small>
        </span>
        <Icon name="chevd" size={16} />
      </button>
      <Popover rect={rect} onClose={close} estH={420} label="Kto platil">
        <div className="am">
          {members.length > 6 && <Search value={q} onChange={setQ} />}
          <div className="am-list">
            {shown.map((m) => {
              const on = selected.includes(m.id);
              const col = memberColor(group, m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  className="am-item"
                  role={multi ? "checkbox" : "option"}
                  aria-checked={multi ? on : undefined}
                  aria-selected={multi ? undefined : on}
                  onClick={() => { if (multi) onToggle(m.id); else { onSet(m.id); close(); } }}
                >
                  <Avatar small name={m.name} color={col} />
                  <span className="grow ellip">{m.name}{m.id === group.meId && <span className="mu"> (ty)</span>}</span>
                  {multi ? <span className="mck" style={on ? { background: col, borderColor: col } : undefined}>{on && <Icon name="check" size={12} stroke={3} />}</span> : on && <Icon name="check" size={16} />}
                </button>
              );
            })}
            {!shown.length && <div className="am-h" style={{ textTransform: "none", letterSpacing: 0 }}>Nič sa nenašlo</div>}
          </div>
          <div className="am-foot">
            <button type="button" className="am-link" onClick={() => { const next = !multi; setMulti(next); if (!next && selected.length > 1) onSet(selected[0]); }}>
              {multi ? "Len jeden platiteľ" : "Platilo viac ľudí"}
            </button>
            {multi && <button type="button" className="am-link" onClick={close}>Hotovo</button>}
          </div>
        </div>
      </Popover>
    </>
  );
}

interface SplitPickerProps {
  group: Group;
  mode: SplitMode;
  onMode: (m: SplitMode) => void;
  on: Record<string, boolean>;
  setOn: (v: Record<string, boolean>) => void;
  values: Record<string, string>;
  setValues: (v: Record<string, string>) => void;
  amounts: number[];
  amount: number;
  diff: number;
  shares: Share[];
}

/** Výber delenia: súhrn v jednom riadku, zoznam členov s hľadaním a štyri spôsoby delenia. */
export function SplitPicker({ group, mode, onMode, on, setOn, values, setValues, amounts, amount, diff, shares }: SplitPickerProps) {
  const { btn, rect, open, close: closeAnchor } = useAnchor();
  const [q, setQ] = useState("");
  const [focus, setFocus] = useState<string | null>(null);
  const members = group.members;
  const n = members.length;
  const u = unitOf(group.currency);
  const parts = members.filter((m, i) => (mode === "equal" ? on[m.id] : (shares[i]?.value ?? 0) > 0));
  const shown = members.filter((m) => !q.trim() || fold(m.name).includes(fold(q.trim())));
  const pctSum = shares.reduce((x, s) => x + s.value, 0) / 100;
  const weightSum = shares.reduce((x, s) => x + s.value, 0);
  const num = (x: number) => String(Math.round(x * 100) / 100).replace(".", ",");

  let sub = "";
  let bad = false;
  if (mode === "equal") sub = parts.length ? `${fmt(amounts[members.indexOf(parts[0])] ?? 0)} ${u} na osobu` : "Vyber aspoň jedného";
  else if (mode === "exact") { sub = diff === 0 ? "Súčet sedí" : diff < 0 ? `Chýba ešte ${fmt(-diff)} ${u}` : `O ${fmt(diff)} ${u} viac`; bad = diff !== 0; }
  else if (mode === "percent") { sub = pctSum === 100 ? "100 %" : pctSum < 100 ? `Chýba ${num(100 - pctSum)} %` : `O ${num(pctSum - 100)} % viac`; bad = pctSum !== 100; }
  else { sub = weightSum > 0 ? `${num(weightSum)} dielov · ${fmt(Math.round(amount / weightSum))} ${u} na diel` : "Zadaj diely"; bad = weightSum <= 0; }
  const title = mode === "equal" ? (parts.length === n ? `Všetci (${n})` : `${parts.length} z ${n}`) : `${parts.length} z ${n} ľudí`;

  const setVal = (id: string, v: string) => setValues({ ...values, [id]: v });
  const fill = (id: string) => {
    if (mode === "exact") setVal(id, fmt((parseCents(values[id] ?? "") ?? 0) - diff));
    else if (mode === "percent") setVal(id, num((parseFloat((values[id] ?? "").replace(",", ".")) || 0) + 100 - pctSum));
  };
  const bulk = (k: "all" | "none" | "inv" | "me") =>
    setOn(Object.fromEntries(members.map((m) => [m.id, k === "all" ? true : k === "none" ? false : k === "me" ? m.id !== group.meId : !on[m.id]])));
  const close = () => { closeAnchor(); setQ(""); setFocus(null); };
  const unit = mode === "exact" ? u : mode === "percent" ? "%" : "dielov";
  const rem = mode === "exact" ? -diff : mode === "percent" ? 100 - pctSum : 0;

  return (
    <>
      <button ref={btn} type="button" className="pick" aria-haspopup="dialog" aria-expanded={rect !== null} onClick={open}>
        <AvatarStack group={group} ids={parts.map((m) => m.id)} />
        <span className="pick-tx">
          <b>{title}</b>
          <small className={bad ? "neg" : ""}>{sub}</small>
        </span>
        <Icon name="chevd" size={16} />
      </button>
      <Popover rect={rect} onClose={close} estH={480} label="Delenie">
        <div className="am">
          <div className="seg" style={{ marginBottom: 8 }}>
            {MODES.map(([k, l]) => (
              <button key={k} type="button" className={mode === k ? "on" : ""} onClick={() => { setFocus(null); onMode(k); }}>{l}</button>
            ))}
          </div>
          <div className="am-qa">
            {mode === "equal" ? (
              <>
                <button type="button" onClick={() => bulk("all")}>Všetci</button>
                <button type="button" onClick={() => bulk("none")}>Nikto</button>
                <button type="button" onClick={() => bulk("inv")}>Obrátiť výber</button>
                {group.meId && <button type="button" onClick={() => bulk("me")}>Všetci okrem mňa</button>}
              </>
            ) : (
              <>
                <button type="button" onClick={() => onMode(mode)}>Rozdeliť rovnako</button>
                <button type="button" onClick={() => setValues({})}>Vynulovať</button>
                <span className={`am-rem ${bad ? "neg" : "pos"}`}>{sub}</span>
              </>
            )}
          </div>
          {n > 6 && <Search value={q} onChange={setQ} />}
          <div className="am-list">
            {shown.map((m) => {
              const i = members.indexOf(m);
              const col = memberColor(group, m.id);
              if (mode === "equal") {
                const isOn = !!on[m.id];
                return (
                  <button key={m.id} type="button" className="am-item" role="checkbox" aria-checked={isOn} onClick={() => setOn({ ...on, [m.id]: !isOn })}>
                    <Avatar small name={m.name} color={col} />
                    <span className="grow ellip">{m.name}</span>
                    <span className="amt small">{isOn ? `${fmt(amounts[i] ?? 0)} ${u}` : ""}</span>
                    <span className="mck" style={isOn ? { background: col, borderColor: col } : undefined}>{isOn && <Icon name="check" size={12} stroke={3} />}</span>
                  </button>
                );
              }
              return (
                <div key={m.id} className="am-item am-row">
                  <Avatar small name={m.name} color={col} />
                  <span className="grow ellip">{m.name}</span>
                  {mode !== "exact" && <span className="mu small tn">{amounts[i] ? `${fmt(amounts[i])} ${u}` : ""}</span>}
                  {focus === m.id && rem > 0 && <button type="button" className="am-fill" onClick={() => fill(m.id)}>+ zvyšok</button>}
                  <input
                    className="inp"
                    inputMode="decimal"
                    value={values[m.id] ?? ""}
                    placeholder="0"
                    onFocus={() => setFocus(m.id)}
                    onChange={(e) => setVal(m.id, e.target.value)}
                    aria-label={`${m.name}: ${mode === "exact" ? "suma" : mode === "percent" ? "percentá" : "diely"}`}
                  />
                  <span className="mu small am-unit">{unit}</span>
                </div>
              );
            })}
            {!shown.length && <div className="am-h" style={{ textTransform: "none", letterSpacing: 0 }}>Nič sa nenašlo</div>}
          </div>
          <div className="am-foot"><span /><button type="button" className="am-link" onClick={close}>Hotovo</button></div>
        </div>
      </Popover>
    </>
  );
}
