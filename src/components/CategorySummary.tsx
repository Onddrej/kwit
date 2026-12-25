"use client";

import Link from "next/link";
import { useState } from "react";
import { S } from "@/lib/i18n";
import { setTripDays, useTripDaysMap } from "@/lib/tripDays";
import { categoryOf, groupCategories, summaryTable, totalsByCategory, tripDays } from "@/lib/categories";
import { tint } from "@/lib/colors";
import { CategoryIcon } from "./CategoryIcon";
import { Icon } from "./icons";
import { fmt, fmtDate } from "@/lib/format";
import type { Category, Member, Transaction } from "@/lib/types";

const SHOWN = 5;

/** Výdavky jednej kategórie pod jej riadkom: najprv 5 najväčších, prepínač na najnovšie, ťuknutím sa otvorí detail. */
function CategoryTxs({ id, color, total, txs, members, unit, mine }: { id: string; color: string; total: number; txs: Transaction[]; members: Member[]; unit: string; mine: boolean }) {
  const [sort, setSort] = useState<"amount" | "date">("amount");
  const [all, setAll] = useState(false);
  const name = (mid: string) => members.find((m) => m.id === mid)?.name ?? "?";
  const list = [...txs].sort((a, b) => (sort === "amount" ? b.amount - a.amount : b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)));
  const shown = all ? list : list.slice(0, SHOWN);
  return (
    <div id={`cat-txs-${id}`} className="cat-txs" style={{ borderColor: color }}>
      <div className="cat-txs-top">
        <span>{S.expenses(txs.length)}{mine ? ` · ${S.tx.yourShare}` : ""}</span>
        <span className="cat-sort" role="group" aria-label={S.summary.order}>
          <button aria-pressed={sort === "amount"} onClick={() => setSort("amount")}>{S.summary.largest}</button>
          <button aria-pressed={sort === "date"} onClick={() => setSort("date")}>{S.summary.newest}</button>
        </span>
      </div>
      {shown.map((t) => {
        const pct = total ? Math.round((t.amount / total) * 100) : 0;
        return (
          <Link key={t.id} href={`/groups/${t.groupId}/tx/${t.id}`} className="cat-tx">
            <span className="grow">
              <b className="ellip">{t.title}</b>
              <span className="mu">{fmtDate(t.date)} · {S.tx.paidBy(t.payers.map((p) => name(p.memberId)).join(", "))}</span>
              <span className="cat-tx-bar"><i style={{ width: `${pct}%`, background: color }} /></span>
            </span>
            <span className="cat-tx-amt tn">{fmt(t.amount)} {unit}<small>{S.percent(pct)}</small></span>
          </Link>
        );
      })}
      {list.length > SHOWN && !all && <button className="cat-more" onClick={() => setAll(true)}>{S.mine.showAll(list.length)}</button>}
    </div>
  );
}

/**
 * Súčty po kategóriách a kopírovanie tabuľky do Excelu / Google Sheets. Ťuknutím na kategóriu sa pod ňou ukážu
 * výdavky, ktoré ju tvoria (naraz jedna). `mine`: sumy v `txs` sú podiely používateľa, nie celé výdavky.
 */
export function CategorySummary({ txs, currency, name, categories = groupCategories(), tools = true, autoDays, groupId, title = S.summary.title, members = [], mine = false }: { txs: Transaction[]; currency: string; name: string; categories?: readonly Category[]; tools?: boolean; autoDays?: number; groupId?: string; title?: string; members?: Member[]; mine?: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  const auto = autoDays ?? tripDays(txs);
  const saved = useTripDaysMap();
  const [copied, setCopied] = useState<"ok" | "fail" | null>(null);
  const d = (groupId ? saved[groupId] : undefined) ?? auto;
  const setDays = (n: number) => groupId && setTripDays(groupId, n);
  const rows = totalsByCategory(txs, categories);
  const total = rows.reduce((a, r) => a + r.total, 0);
  const max = Math.max(...rows.map((r) => r.total), 1);
  const unit = currency === "EUR" ? "€" : currency;

  const copy = async () => {
    const text = summaryTable(txs, d, name, categories);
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
        {rows.map((r) => {
          const isOpen = open === r.id && r.count > 0;
          return (
            <div key={r.id}>
              <button
                className="cat-row"
                style={{ opacity: r.total ? 1 : 0.45 }}
                disabled={!r.count}
                aria-expanded={r.count ? isOpen : undefined}
                aria-controls={isOpen ? `cat-txs-${r.id}` : undefined}
                onClick={() => setOpen(isOpen ? null : r.id)}
              >
                <span aria-hidden="true" className="cat-ico" style={{ background: tint(r.color, 0.16), color: r.color }}><CategoryIcon name={r.icon} size={16} /></span>
                <span className="grow">
                  <span className="cat-line">
                    <span>{r.label}</span>
                    <b className="tn">{fmt(r.total)} {unit}</b>
                  </span>
                  <span className="cat-bar"><i style={{ width: `${(r.total / max) * 100}%`, background: r.color }} /></span>
                </span>
                <span className={`cat-chev${isOpen ? " up" : ""}`} aria-hidden="true">{r.count ? <Icon name="chevd" size={16} /> : null}</span>
              </button>
              {isOpen && (
                <CategoryTxs
                  key={r.id}
                  id={r.id}
                  color={r.color}
                  total={r.total}
                  txs={txs.filter((t) => t.type === "expense" && categoryOf(t, categories) === r.id)}
                  members={members}
                  unit={unit}
                  mine={mine}
                />
              )}
            </div>
          );
        })}
        {tools && (
          <>
        <div className="fx-between">
          <label className="mu small" htmlFor="trip-days">{S.summary.days}</label>
          <div className="stepper">
            <button aria-label={S.summary.fewer} onClick={() => setDays(Math.max(1, d - 1))}>−</button>
            <input id="trip-days" inputMode="numeric" value={d} onChange={(e) => setDays(parseInt(e.target.value, 10) || 1)} />
            <button aria-label={S.summary.more} onClick={() => setDays(d + 1)}>+</button>
          </div>
          <span className="mu small tn">{fmt(Math.round(total / d))} {unit} {S.perDay}</span>
        </div>
        <button className="btn soft block" style={{ marginTop: 12 }} onClick={copy} disabled={!total}>
          {copied === "ok" ? S.summary.copied : copied === "fail" ? S.summary.copyFailed : S.summary.copy}
        </button>
          </>
        )}
      </div>
    </>
  );
}
