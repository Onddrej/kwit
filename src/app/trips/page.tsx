"use client";

import Link from "next/link";
import { StackBar } from "@/components/CategoryViz";
import { BottomNav, Header, Loading } from "@/components/ui";
import { groupCategories, myShareTxs, totalsByCategory, tripDays } from "@/lib/categories";
import { groupBanner } from "@/lib/colors";
import { fmtDate, money, plural } from "@/lib/format";
import { ScopeToggle } from "@/components/ScopeToggle";
import { useData } from "@/lib/store";
import { useTripDaysMap } from "@/lib/tripDays";
import { useTripScope } from "@/lib/tripScope";

/** Prehľad výletov: súčet výdavkov a rozpad podľa kategórií pre každú skupinu. */
export default function Trips() {
  const data = useData();
  const scope = useTripScope();
  const savedDays = useTripDaysMap();
  if (!data) return <Loading />;

  const trips = data.groups
    .map((g) => {
      const txs = data.transactions.filter((t) => t.groupId === g.id);
      const allTotal = totalsByCategory(txs, groupCategories(g)).reduce((a, t) => a + t.total, 0);
      const mine = scope === "mine" && g.meId;
      const totals = totalsByCategory(mine ? myShareTxs(txs, g.meId!) : txs, groupCategories(g));
      const total = totals.reduce((a, t) => a + t.total, 0);
      const dates = txs.filter((t) => t.type === "expense").map((t) => t.date).sort();
      return { g, totals, total, allTotal, whole: scope === "mine" && !g.meId, days: savedDays[g.id] ?? tripDays(txs), from: dates[0], to: dates[dates.length - 1] };
    })
    .filter((t) => t.allTotal > 0)
    .sort((a, b) => b.from.localeCompare(a.from));

  return (
    <main className="screen">
      <Header title={<h1 className="h1">Výlety</h1>} />
      {data.groups.length > 0 && <ScopeToggle />}
      {trips.length === 0 ? (
        <div className="card empty"><p className="mu">Zatiaľ žiadne výdavky. Pridaj ich v skupine a prehľad sa zobrazí tu.</p></div>
      ) : (
        <>
          <div className="stack" style={{ marginTop: 4 }}>
            {trips.map(({ g, totals, total, whole, days, from, to }) => (
              <Link key={g.id} href={`/trips/${g.id}`} className="card" style={{ padding: 0, display: "block", overflow: "hidden" }}>
                <div className="tbanner" style={g.photo ? undefined : { background: groupBanner(g) }}>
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
                      {whole && <span className="tag" style={{ marginLeft: 0, marginRight: 6 }}>celá skupina</span>}
                      {from === to ? fmtDate(from) : `${fmtDate(from)} – ${fmtDate(to)}`} · {plural(days, "deň", "dni", "dní")}
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <b className="tn">{money(total, g.currency)}</b>
                    <div className="mu small tn">{money(Math.round(total / days), g.currency)} / deň</div>
                  </div>
                </div>
                <StackBar totals={totals} />
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
      <BottomNav active="trips" />
    </main>
  );
}
