"use client";

import Link from "next/link";
import { useState } from "react";
import { fmtRate } from "./CashForm";
import { Icon } from "./icons";
import { Avatar } from "./ui";
import "./cash.css";
import { allWallets, foreignCurrencies } from "@/lib/cash";
import { memberColor } from "@/lib/colors";
import { fmtDate, money, unit } from "@/lib/format";
import { S } from "@/lib/i18n";
import type { Group, Transaction } from "@/lib/types";

/**
 * Sekcia „Hotovosť“ na stránke skupiny: koľko hotovosti v cudzej mene komu zostáva a z akých výberov.
 * Zobrazí sa, až keď skupina použije inú menu než základnú. `all` sú všetky transakcie skupiny vrátane výberov.
 */
export function CashSection({ group, all }: { group: Group; all: Transaction[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const curs = foreignCurrencies(group, all);
  if (!curs.length) return null;
  const ws = allWallets(group, all);
  const name = (id: string) => group.members.find((m) => m.id === id)?.name ?? "?";
  const add = `/groups/${group.id}/tx/new?type=withdrawal`;
  const gu = unit(group.currency);

  return (
    <>
      <div className="sec"><b>{S.cash.title}</b>{!group.archived && ws.length > 0 && <Link className="mu small" href={add}>{S.cash.addLink}</Link>}</div>
      {ws.length ? (
        <div className="card list">
          {ws.map((w) => {
            const key = `${w.currency}:${w.memberId}`;
            const isOpen = open === key;
            return (
              <div key={key}>
                <button type="button" className="rowi cash-row" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : key)}>
                  <Avatar name={name(w.memberId)} color={memberColor(group, w.memberId)} />
                  <div className="grow">
                    <b className="clamp2">{name(w.memberId)} · {w.currency}</b>
                    <div className="mu small">{S.cash.withdrawals(w.pockets.length)} · {S.cash.rate} {fmtRate(w.base / w.cash)} {gu}</div>
                  </div>
                  <div className="r">
                    <b className={w.left < 0 ? "neg" : undefined}>{money(w.left, w.currency)}</b>
                    <small>{w.left < 0 ? S.cash.missing : S.cash.leftOf(money(w.cash, w.currency))}</small>
                  </div>
                  <span className="mu" style={{ display: "flex", transform: isOpen ? "rotate(90deg)" : undefined }}><Icon name="chev" size={18} /></span>
                </button>
                {isOpen &&
                  w.pockets.map((p) => (
                    <Link key={p.tx.id} href={`/groups/${group.id}/tx/${p.tx.id}`} className="rowi cash-row cash-pocket">
                      <div className="ti t"><Icon name="cash" size={18} /></div>
                      <div className="grow">
                        <b>{S.cash.swapped(money(p.cash, w.currency), money(p.base, group.currency))}</b>
                        <div className="mu small">{fmtDate(p.tx.date)} · {p.fee ? S.cash.fee(money(p.fee, w.currency)) : S.cash.noFee} · {fmtRate(p.rate)} {gu}{p.tx.pending ? ` · ${S.tx.waiting}` : ""}</div>
                      </div>
                      <div className="r">{p.left > 0 ? <><b>{money(p.left, w.currency)}</b><small>{S.cash.left}</small></> : <small>{S.cash.spent}</small>}</div>
                    </Link>
                  ))}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card cash-empty">
          <div className="ti t"><Icon name="cash" size={18} /></div>
          <div>
            <p className="small">{S.cash.empty(curs[0])}</p>
            {!group.archived && <Link className="btn sm" href={add}>{S.cash.addButton}</Link>}
          </div>
        </div>
      )}
    </>
  );
}
