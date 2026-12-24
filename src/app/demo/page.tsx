"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Header, Loading } from "@/components/ui";
import { isDemo } from "@/lib/demo";
import { startDemo } from "@/lib/store";

/** Otvorí ukážku: ukážkové skupiny s vlastným úložiskom, oddelené od skutočných skupín v zariadení. */
export default function Demo() {
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (isDemo()) router.replace("/");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- výsledok zápisu do úložiska sa inak zistiť nedá
    else if (!startDemo()) setFailed(true);
  }, [router]);

  if (!failed) return <Loading />;
  return (
    <main className="screen">
      <Header back="/" title="Ukážka" />
      <div className="card empty">
        <p className="mu">Ukážka sa nedá spustiť, lebo prehliadač stránkam nedovoľuje ukladať dáta. Skús to mimo súkromného okna.</p>
        <Link className="btn" href="/">Späť na skupiny</Link>
      </div>
    </main>
  );
}
