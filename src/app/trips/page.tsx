"use client";

import Link from "next/link";
import { Legend, StackBar } from "@/components/CategoryViz";
import { BottomNav, GroupPhoto, Header, Loading } from "@/components/ui";
import { totalsByCategory, tripDays } from "@/lib/categories";
import { fmt, fmtDate, plural } from "@/lib/format";
import { useData } from "@/lib/store";

/** Prehľad výletov: súčet výdavkov a rozpad podľa kategórií pre každú skupinu. */
export default function Trips() {
  const data = useData();
  if (!data) return <Loading />;

  const trips = data.groups
    .map((g) => {
      const txs = data.transactions.filter((t) => t.groupId === g.id);
      const totals = totalsByCategory(txs);
      const total = totals.reduce((a, t) => a + t.total, 0);
      const dates = txs.filter((t) => t.type === "expense").map((t) => t.date).sort();
      return { g, totals, total, days: tripDays(txs), from: dates[0], to: dates[dates.length - 1] };
    })
    .filter((t) => t.total > 0)
    .sort((a, b) => b.from.localeCompare(a.from));

  const all = totalsByCategory([]).map((row) => ({
    ...row,
    total: trips.reduce((a, t) => a + (t.totals.find((x) => x.id === row.id)?.total ?? 0), 0),
  }));
  const grand = all.reduce((a, t) => a + t.total, 0);

  return (
    <main className="screen">
      <Header title={<h1 className="h1">Výlety</h1>} />
      {trips.length === 0 ? (
        <div className="card empty"><p className="mu">Zatiaľ žiadne výdavky. Pridaj ich v skupine a prehľad sa zobrazí tu.</p></div>
      ) : (
        <>
          <div className="card" style={{ padding: 16 }}>
            <div className="mu small">Minuté spolu · {plural(trips.length, "výlet", "výlety", "výletov")}</div>
            <div className="big tn" style={{ fontSize: 34, margin: "2px 0 10px" }}>{fmt(grand)} €</div>
            <StackBar totals={all} height={12} />
            <div style={{ marginTop: 10 }}><Legend totals={all} /></div>
          </div>

          <div className="sec"><b>Výlety</b></div>
          <div className="stack">
            {trips.map(({ g, totals, total, days, from, to }) => (
              <Link key={g.id} href={`/trips/${g.id}`} className="card" style={{ padding: 14, display: "block" }}>
                <div className="rowi" style={{ padding: "0 0 10px", border: 0 }}>
                  <GroupPhoto group={g} size={44} />
                  <div className="grow">
                    <b style={{ fontSize: 15 }}>{g.name}</b>
                    <div className="mu small">
                      {from === to ? fmtDate(from) : `${fmtDate(from)} – ${fmtDate(to)}`} · {plural(days, "deň", "dni", "dní")}
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <b className="tn">{fmt(total)} €</b>
                    <div className="mu small tn">{fmt(Math.round(total / days))} € / deň</div>
                  </div>
                </div>
                <StackBar totals={totals} />
              </Link>
            ))}
          </div>
        </>
      )}
      <BottomNav active="trips" plusHref="/groups/new" />
    </main>
  );
}
