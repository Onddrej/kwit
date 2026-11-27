"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LogoMark } from "@/components/Logo";
import { Header } from "@/components/ui";
import { joinGroup } from "@/lib/store";

/** Otvorenie zdieľaného odkazu: pripojí skupinu k tomuto zariadeniu a otvorí ju. */
export default function Join() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    void joinGroup(token).then((id) => {
      if (!live) return;
      if (id) router.replace(`/groups/${id}`);
      else setFailed(true);
    });
    return () => {
      live = false;
    };
  }, [token, router]);

  return (
    <main className="screen">
      <Header title="Pripájam skupinu" />
      {failed ? (
        <div className="card empty">
          <p className="mu">Odkaz už neplatí, alebo sa nepodarilo pripojiť k serveru. Požiadaj správcu o nový odkaz.</p>
          <Link className="btn" href="/join">Zadať kód</Link>
          <div className="empty-links"><Link href="/">Späť na skupiny</Link></div>
        </div>
      ) : (
        <div className="card empty" aria-busy="true">
          <div className="coinbox"><LogoMark anim="load" tone="green" size={72} /></div>
          <p className="mu">Chvíľku…</p>
        </div>
      )}
    </main>
  );
}
