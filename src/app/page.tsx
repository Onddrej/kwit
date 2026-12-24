"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useDemo } from "@/components/DemoBar";
import { Icon } from "@/components/icons";
import { LogoMark } from "@/components/Logo";
import { GroupReorder } from "@/components/GroupReorder";
import { InstallNudge } from "@/components/InstallNudge";
import { GroupPhoto, Loading } from "@/components/ui";
import { computeBalances } from "@/lib/balances";
import { money, moneySigned, plural } from "@/lib/format";
import { moveGroup, sortGroups } from "@/lib/groupOrder";
import { holdGroupOrder, saveGroupOrder, useGroupOrder } from "@/lib/groupOrderStore";
import { startDemo, useData } from "@/lib/store";
import type { Group } from "@/lib/types";

function GroupInfo({ g, count }: { g: Group; count: number }) {
  return (
    <>
      <GroupPhoto group={g} />
      <div className="grow">
        <b className="ellip" style={{ display: "block" }}>{g.name}{g.archived && <span className="tag">archív</span>}</b>
        <div className="mu small">{plural(g.members.length, "člen", "členovia", "členov")} · {plural(count, "transakcia", "transakcie", "transakcií")}</div>
      </div>
    </>
  );
}

function GroupRow({ g, mine, count }: { g: Group; mine: number | null; count: number }) {
  return (
    <Link href={`/groups/${g.id}`} className="rowi">
      <GroupInfo g={g} count={count} />
      {mine !== null && (
        <div className="amtcol">
          <small>{mine > 0 ? "v pluse" : mine < 0 ? "dlžíš" : "stav"}</small>
          <div className={`amt pill ${mine > 0 ? "pos" : mine < 0 ? "neg" : "mu"}`}>{mine === 0 ? "Vyrovnané" : moneySigned(mine, g.currency)}</div>
        </div>
      )}
    </Link>
  );
}

export default function Home() {
  const data = useData();
  const demo = useDemo();
  const router = useRouter();
  const order = useGroupOrder();
  const [showArchive, setShowArchive] = useState(false);
  const [sorting, setSorting] = useState(false);
  useEffect(() => {
    holdGroupOrder(sorting);
    return () => holdGroupOrder(false);
  }, [sorting]);
  if (!data) return <Loading />;

  const allRows = sortGroups(data.groups, order).map((g) => {
    const txs = data.transactions.filter((t) => t.groupId === g.id);
    const bal = computeBalances(g.members, txs);
    return { g, mine: g.meId ? bal.get(g.meId) ?? 0 : null, count: txs.filter((t) => t.type !== "withdrawal").length };
  });
  // aj id, ktoré toto zariadenie nemá (skupiny z iného zariadenia účtu), aby sa ich miesto nestratilo
  const known = new Set(order);
  const sortedIds = [...order, ...allRows.map((r) => r.g.id).filter((id) => !known.has(id))];
  const rows = allRows.filter((r) => !r.g.archived);
  const archivedRows = allRows.filter((r) => r.g.archived);
  // sumy v rôznych menách sa nesčítavajú: každá mena má vlastný zostatok (najprv mena s najviac skupinami)
  const byCurrency = new Map<string, { owed: number; owe: number; groups: number }>();
  for (const r of rows) {
    const t = byCurrency.get(r.g.currency) ?? { owed: 0, owe: 0, groups: 0 };
    t.owed += Math.max(0, r.mine ?? 0);
    t.owe += Math.max(0, -(r.mine ?? 0));
    t.groups += 1;
    byCurrency.set(r.g.currency, t);
  }
  const totals = [...byCurrency].map(([currency, t]) => ({ currency, ...t, total: t.owed - t.owe })).sort((a, b) => b.groups - a.groups);

  return (
    <main className="screen">
      <div className="home-hdr">
        <LogoMark tile size={38} />
        <span className="home-word" translate="no">kwit</span>
        <h1 className="sr-only">Tvoje skupiny</h1>
      </div>

      {rows.length === 0 ? (
        <div className="card empty">
          <div className="coinbox"><LogoMark anim="float" tone="green" size={84} /></div>
          <div className="h1" style={{ fontSize: "var(--fs-xl)" }}>Zatiaľ žiadna skupina</div>
          <p className="mu">Pripoj sa odkazom od správcu skupiny, alebo sa prihlás a založ vlastnú pre výlet, byt či obedy.</p>
          <Link href="/join" className="btn block lg">Pripojiť sa ku skupine</Link>
          <Link href="/groups/new" className="btn ghost block" style={{ marginTop: 8 }}>+ Nová skupina</Link>
          <div className="empty-links">
            <Link href="/profile">Prihlásiť sa ako správca</Link>
            <button onClick={() => { if (!startDemo()) router.push("/demo"); }}>Vyskúšať s ukážkovými dátami</button>
          </div>
        </div>
      ) : (
        <>
          <div className="card hero" style={{ padding: "20px 20px 18px" }}>
            <div className="mu small">Tvoj celkový zostatok</div>
            {totals.map(({ currency, total, owed, owe }, i) => (
              <div key={currency} style={i ? { marginTop: 14, paddingTop: 12, borderTop: "1px solid rgba(255, 255, 255, 0.2)" } : undefined}>
                <div className={`big tn ${total > 0 ? "pos" : total < 0 ? "neg" : ""}`} style={{ fontSize: totals.length > 1 ? "var(--fs-2xl)" : "var(--fs-3xl)", margin: "4px 0 12px" }}>
                  {moneySigned(total, currency)}
                </div>
                <div className="row">
                  <div><div className="mu small">Dlhujú ti</div><div className="amt pos">{money(owed, currency)}</div></div>
                  <div><div className="mu small">Ty dlžíš</div><div className="amt neg">{money(owe, currency)}</div></div>
                </div>
              </div>
            ))}
          </div>

          <div className="sec">
            <b>Skupiny <span className="mu small">· {rows.length}</span></b>
            {rows.length > 1 && <button className="small go-edit" onClick={() => setSorting((v) => !v)}>{sorting ? "Hotovo" : "Upraviť poradie"}</button>}
          </div>
          {sorting && rows.length > 1 ? (
            <GroupReorder
              items={rows.map((r) => ({ id: r.g.id, name: r.g.name, body: <GroupInfo g={r.g} count={r.count} /> }))}
              onMove={(from, to) => saveGroupOrder(moveGroup(sortedIds, rows.map((r) => r.g.id), from, to))}
            />
          ) : rows.length > 0 ? (
            <div className="card list">{rows.map((r) => <GroupRow key={r.g.id} {...r} />)}</div>
          ) : (
            <div className="card empty"><p className="mu">Všetky skupiny sú v archíve.</p></div>
          )}
          {!demo && <InstallNudge canTransfer={data.groups.some((g) => g.token)} />}
          <div className="row" style={{ marginTop: 14, gap: 8 }}>
            <Link href="/groups/new" className="btn ghost">+ Nová skupina</Link>
            <Link href="/join" className="btn soft">Pripojiť sa</Link>
          </div>

          {archivedRows.length > 0 && (
            <>
              <button className="sec" style={{ width: "100%", alignItems: "center" }} aria-expanded={showArchive} onClick={() => setShowArchive((v) => !v)}>
                <b>Archív <span className="mu small">· {archivedRows.length}</span></b>
                <span className={`mu chev${showArchive ? " up" : ""}`}><Icon name="chevd" size={18} /></span>
              </button>
              {showArchive && <div className="card list" style={{ opacity: 0.8 }}>{archivedRows.map((r) => <GroupRow key={r.g.id} {...r} />)}</div>}
            </>
          )}
        </>
      )}
    </main>
  );
}
