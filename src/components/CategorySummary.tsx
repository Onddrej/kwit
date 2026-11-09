"use client";

import { useState } from "react";
import { setTripDays, useTripDaysMap } from "@/lib/tripDays";
import { CATEGORY_COLORS, summaryTable, totalsByCategory, tripDays } from "@/lib/categories";
import { tint } from "@/lib/colors";
import { Icon } from "./icons";
import { fmt } from "@/lib/format";
import type { Transaction } from "@/lib/types";

/** Súčty po kategóriách a kopírovanie tabuľky do Excelu / Google Sheets. */
export function CategorySummary({ txs, currency, name, tools = true, autoDays, groupId, title = "Výdavky podľa kategórií" }: { txs: Transaction[]; currency: string; name: string; tools?: boolean; autoDays?: number; groupId?: string; title?: string }) {
  const auto = autoDays ?? tripDays(txs);
  const saved = useTripDaysMap();
  const [copied, setCopied] = useState<"ok" | "fail" | null>(null);
  const d = (groupId ? saved[groupId] : undefined) ?? auto;
  const setDays = (n: number) => groupId && setTripDays(groupId, n);
  const rows = totalsByCategory(txs);
  const total = rows.reduce((a, r) => a + r.total, 0);
  const max = Math.max(...rows.map((r) => r.total), 1);
  const unit = currency === "EUR" ? "€" : currency;

  const copy = async () => {
    const text = summaryTable(txs, d, name);
    try {
      await navigator.clipboard.writeText(text);
      setCopied("ok");
    } catch {
      // záloha pre nezabezpečený kontext (napr. http na lokálnej sieti)
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      const ok = document.execCommand("copy");
      ta.remove();
      setCopied(ok ? "ok" : "fail");
    }
    setTimeout(() => setCopied(null), 20000);
  };

  return (
    <>
      <div className="sec">
        <b>{title}</b>
        <span className="mu small tn">{fmt(total)} {unit}</span>
      </div>
      <div className="card" style={{ padding: "6px 14px 14px" }}>
        {rows.map((r) => (
          <div key={r.id} className="cat-row" style={{ opacity: r.total ? 1 : 0.45 }}>
            <span aria-hidden="true" className="cat-ico" style={{ background: tint(CATEGORY_COLORS[r.id], 0.16), color: CATEGORY_COLORS[r.id] }}><Icon name={r.icon} size={16} /></span>
            <div className="grow">
              <div className="cat-line">
                <span>{r.label}</span>
                <b className="tn">{fmt(r.total)} {unit}</b>
              </div>
              <div className="cat-bar"><i style={{ width: `${(r.total / max) * 100}%`, background: CATEGORY_COLORS[r.id] }} /></div>
            </div>
          </div>
        ))}
        {tools && (
          <>
        <div className="fx-between">
          <label className="mu small" htmlFor="trip-days">Dní výletu</label>
          <div className="stepper">
            <button aria-label="Menej dní" onClick={() => setDays(Math.max(1, d - 1))}>−</button>
            <input id="trip-days" inputMode="numeric" value={d} onChange={(e) => setDays(parseInt(e.target.value, 10) || 1)} />
            <button aria-label="Viac dní" onClick={() => setDays(d + 1)}>+</button>
          </div>
          <span className="mu small tn">{fmt(Math.round(total / d))} {unit} / deň</span>
        </div>
        <button className="btn soft block" style={{ marginTop: 12 }} onClick={copy} disabled={!total}>
          {copied === "ok" ? "✓ Skopírované, vlož do Excelu" : copied === "fail" ? "Kopírovanie sa nepodarilo" : "Kopírovať tabuľku pre Excel"}
        </button>
          </>
        )}
      </div>
    </>
  );
}
