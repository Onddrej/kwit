"use client";

import Link from "next/link";
import { StackBar } from "@/components/CategoryViz";
import { BottomNav, Header, Loading } from "@/components/ui";
import { totalsByCategory, tripDays } from "@/lib/categories";
import { fmt, fmtDate, plural } from "@/lib/format";
import { useData } from "@/lib/store";

const BANNERS = [
  "linear-gradient(135deg, #b7d9c8, #6fa88b)",
  "linear-gradient(135deg, #e3c9a3, #b78a64)",
  "linear-gradient(135deg, #a9d1e3, #5b93b5)",
];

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

  return (
    <main className="screen">
      <Header title={<h1 className="h1">Výlety</h1>} />
      {trips.length === 0 ? (
        <div className="card empty"><p className="mu">Zatiaľ žiadne výdavky. Pridaj ich v skupine a prehľad sa zobrazí tu.</p></div>
      ) : (
        <>
          <div className="stack" style={{ marginTop: 4 }}>
            {trips.map(({ g, totals, total, days, from, to }, i) => (
              <Link key={g.id} href={`/trips/${g.id}`} className="card" style={{ padding: 0, display: "block", overflow: "hidden" }}>
                <div className="tbanner" style={g.photo ? undefined : { background: BANNERS[i % BANNERS.length] }}>
                  {g.photo && (
                    // eslint-disable-next-line @next/next/no-img-element -- data URL
                    <img src={g.photo} alt="" />
                  )}
                  <b>{g.name}</b>
                </div>
                <div style={{ padding: 14 }}>
                <div className="rowi" style={{ padding: "0 0 10px", border: 0 }}>
                  <div className="grow">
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
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
      <BottomNav active="trips" plusHref="/groups/new" />
    </main>
  );
}
