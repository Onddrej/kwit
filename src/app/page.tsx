"use client";

import Link from "next/link";
import { LogoMark } from "@/components/Logo";
import { Avatar, BottomNav, GroupPhoto, Loading } from "@/components/ui";
import { computeBalances } from "@/lib/balances";
import { fmt, fmtSigned, plural } from "@/lib/format";
import { seedDemo, useData } from "@/lib/store";

export default function Home() {
  const data = useData();
  if (!data) return <Loading />;

  const rows = [...data.groups].sort((a, b) => Number(!!a.archived) - Number(!!b.archived)).map((g) => {
    const txs = data.transactions.filter((t) => t.groupId === g.id);
    const bal = computeBalances(g.members, txs);
    return { g, mine: g.meId ? bal.get(g.meId) ?? 0 : null, count: txs.length };
  });
  const owed = rows.reduce((a, r) => a + Math.max(0, r.mine ?? 0), 0);
  const owe = rows.reduce((a, r) => a + Math.max(0, -(r.mine ?? 0)), 0);
  const total = owed - owe;
  const me = data.groups.find((g) => g.meId)?.members.find((m) => m.id === data.groups.find((x) => x.meId)?.meId);

  return (
    <main className="screen">
      <div className="hdr" style={{ margin: "10px 0 14px" }}>
        <span className="home-logo"><LogoMark tile size={38} /></span>
        <div style={{ flex: 1 }}>
          <div className="eyebrow">{me ? `Ahoj, ${me.name}` : "Ahoj"}</div>
          <h1 className="h1" style={{ marginTop: 2 }}>Tvoje skupiny</h1>
        </div>
        {me && <Link href="/profile" aria-label="Profil"><Avatar name={me.name} accent large /></Link>}
      </div>

      {rows.length === 0 ? (
        <div className="card empty">
          <div className="coinbox"><LogoMark anim="float" tone="green" size={84} /></div>
          <div className="h1" style={{ fontSize: 22 }}>Zatiaľ žiadna skupina</div>
          <p className="mu">Pripoj sa odkazom od správcu skupiny, alebo sa prihlás a založ vlastnú pre výlet, byt či obedy.</p>
          <Link href="/groups/new" className="btn block lg">+ Nová skupina</Link>
          <div className="empty-links">
            <Link href="/profile">Prihlásiť sa ako správca</Link>
            <button onClick={() => { seedDemo(); }}>Vyskúšať s ukážkovými dátami</button>
          </div>
        </div>
      ) : (
        <>
          <div className="card hero" style={{ padding: "20px 20px 18px" }}>
            <div className="mu small">Tvoj celkový zostatok</div>
            <div className={`big tn ${total > 0 ? "pos" : total < 0 ? "neg" : ""}`} style={{ fontSize: 38, margin: "4px 0 12px" }}>
              {fmtSigned(total)} €
            </div>
            <div className="row">
              <div><div className="mu small">Dlhujú ti</div><div className="amt pos">{fmt(owed)} €</div></div>
              <div><div className="mu small">Ty dlžíš</div><div className="amt neg">{fmt(owe)} €</div></div>
            </div>
          </div>

          <div className="sec"><b>Skupiny</b><span className="mu small">{rows.length}</span></div>
          <div className="card list">
            {rows.map(({ g, mine, count }) => (
              <Link key={g.id} href={`/groups/${g.id}`} className="rowi">
                <GroupPhoto group={g} />
                <div className="grow">
                  <b className="ellip" style={{ display: "block" }}>{g.name}{g.archived && <span className="tag">archív</span>}</b>
                  <div className="mu small">{plural(g.members.length, "člen", "členovia", "členov")} · {plural(count, "transakcia", "transakcie", "transakcií")}</div>
                </div>
                {mine !== null && (
                  <div className="amtcol">
                    <small>{mine > 0 ? "v pluse" : mine < 0 ? "dlžíš" : "stav"}</small>
                    <div className={`amt pill ${mine > 0 ? "pos" : mine < 0 ? "neg" : "mu"}`}>{mine === 0 ? "Vyrovnané" : `${fmtSigned(mine)} €`}</div>
                  </div>
                )}
              </Link>
            ))}
          </div>
          <Link href="/groups/new" className="btn ghost block" style={{ marginTop: 14 }}>+ Nová skupina</Link>
        </>
      )}
      <BottomNav active="groups" plusHref="/groups/new" />
    </main>
  );
}
