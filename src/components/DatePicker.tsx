"use client";

import { useRef, useState } from "react";
import { fmtDate, today } from "@/lib/format";
import { Icon } from "./icons";
import { Popover } from "./Popover";

const MONTHS = ["január", "február", "marec", "apríl", "máj", "jún", "júl", "august", "september", "október", "november", "december"];
const WEEKDAYS = ["Po", "Ut", "St", "Št", "Pi", "So", "Ne"];

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

/** Výber dátumu v štýle appky (náhrada za natívny input type=date). Hodnota je YYYY-MM-DD. */
export function DatePicker({ value, onChange, id, align = "right" }: { value: string; onChange: (iso: string) => void; id?: string; align?: "left" | "right" }) {
  const btn = useRef<HTMLButtonElement>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const base = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : today();
  const [view, setView] = useState(() => ({ y: Number(base.slice(0, 4)), m: Number(base.slice(5, 7)) - 1 }));
  const close = () => setRect(null);
  const t = today();

  const first = (new Date(view.y, view.m, 1).getDay() + 6) % 7;
  const days = new Date(view.y, view.m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const step = (d: number) => setView(({ y, m }) => {
    const n = new Date(y, m + d, 1);
    return { y: n.getFullYear(), m: n.getMonth() };
  });
  const pick = (iso: string) => {
    onChange(iso);
    close();
    btn.current?.focus();
  };

  return (
    <>
      <button
        ref={btn}
        id={id}
        type="button"
        className="dd-trigger dd-field"
        aria-haspopup="dialog"
        aria-expanded={rect !== null}
        onClick={() => {
          setView({ y: Number(base.slice(0, 4)), m: Number(base.slice(5, 7)) - 1 });
          setRect(btn.current?.getBoundingClientRect() ?? null);
        }}
      >
        <span className="dd-val">{value === t ? "Dnes, " : ""}{fmtDate(base, true)}</span>
        <Icon name="calendar" size={16} />
      </button>
      <Popover rect={rect} onClose={close} align={align} estH={360} label="Výber dátumu">
        <div className="cal">
          <div className="cal-h">
            <button type="button" className="icon-btn" aria-label="Predchádzajúci mesiac" onClick={() => step(-1)}><Icon name="chevl" size={18} /></button>
            <b>{MONTHS[view.m]} {view.y}</b>
            <button type="button" className="icon-btn" aria-label="Nasledujúci mesiac" onClick={() => step(1)}><Icon name="chev" size={18} /></button>
          </div>
          <div className="cal-g">
            {WEEKDAYS.map((w) => <div key={w} className="cal-w">{w}</div>)}
            {cells.map((d, i) => {
              if (d === null) return <span key={`b${i}`} />;
              const v = iso(view.y, view.m, d);
              return (
                <button key={v} type="button" className={`cal-d${v === value ? " sel" : ""}${v === t ? " today" : ""}`} aria-pressed={v === value} aria-label={fmtDate(v, true)} onClick={() => pick(v)}>
                  {d}
                </button>
              );
            })}
          </div>
          <button type="button" className="btn soft block" style={{ marginTop: 8 }} onClick={() => pick(t)}>Dnes</button>
        </div>
      </Popover>
    </>
  );
}
