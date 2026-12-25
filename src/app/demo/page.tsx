"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Header, Loading } from "@/components/ui";
import { demoLang, isDemo } from "@/lib/demo";
import { currentLang, S } from "@/lib/i18n";
import { startDemo } from "@/lib/store";

/** Otvorí ukážku: ukážkové skupiny s vlastným úložiskom, oddelené od skutočných skupín v zariadení. */
export default function Demo() {
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    // ukážka spustená v druhom jazyku sa založí odznova
    if (isDemo() && demoLang() === currentLang()) router.replace("/");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- výsledok zápisu do úložiska sa inak zistiť nedá
    else if (!startDemo()) setFailed(true);
  }, [router]);

  if (!failed) return <Loading />;
  return (
    <main className="screen">
      <Header back="/" title={S.demo.title} />
      <div className="card empty">
        <p className="mu">{S.demo.blocked}</p>
        <Link className="btn" href="/">{S.backToGroups}</Link>
      </div>
    </main>
  );
}
