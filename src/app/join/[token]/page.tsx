"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LogoMark } from "@/components/Logo";
import { Header } from "@/components/ui";
import { S } from "@/lib/i18n";
import { joinGroup } from "@/lib/store";

/** Otvorenie zdieľaného odkazu: pripojí skupinu k tomuto zariadeniu a otvorí ju. */
export default function Join() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    // názov karty je zo servera po slovensky (kvôli náhľadu odkazu) a React ho dopĺňa aj neskôr, preto ho strážime
    const translate = () => {
      if (document.title !== S.join.tabTitle) document.title = S.join.tabTitle;
    };
    translate();
    const watch = new MutationObserver(translate);
    watch.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => watch.disconnect();
  }, []);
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
      <Header title={S.join.loading} />
      {failed ? (
        <div className="card empty">
          <p className="mu">{S.join.failed}</p>
          <Link className="btn" href="/">{S.backToGroups}</Link>
        </div>
      ) : (
        <div className="card empty" aria-busy="true">
          <div className="coinbox"><LogoMark anim="load" tone="green" size={72} /></div>
          <p className="mu">{S.join.moment}</p>
        </div>
      )}
    </main>
  );
}
