"use client";

import { Icon } from "@/components/icons";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useDemo } from "@/components/DemoBar";
import { InstallCard } from "@/components/InstallCard";
import { TransferCard } from "@/components/TransferCard";
import { LogoMark } from "@/components/Logo";
import { Header, Loading } from "@/components/ui";
import { ask } from "@/lib/ask";
import { sendLoginLink, signOut, useUser } from "@/lib/auth";
import { exitDemo } from "@/lib/demo";
import { plural } from "@/lib/format";
import { pendingCount, resetAll, useData } from "@/lib/store";

export default function Profile() {
  const data = useData();
  const demo = useDemo();
  const router = useRouter();
  const { user, loading } = useUser();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<"" | "ok" | string>("");
  const [busy, setBusy] = useState(false);
  if (!data || loading) return <Loading />;
  // prihlásenie, prenos aj mazanie dát patria skutočnému zariadeniu, nie ukážke
  if (demo)
    return (
      <main className="screen">
        <Header title={<h1 className="h1">Profil</h1>} />
        <div className="card empty">
          <p className="mu">Prihlásenie, inštaláciu appky a prenos skupín nájdeš v Profile po skončení ukážky.</p>
          <button className="btn" onClick={() => exitDemo("/profile")}>Ukončiť ukážku</button>
        </div>
      </main>
    );

  const login = async () => {
    setBusy(true);
    const err = await sendLoginLink(email);
    setBusy(false);
    setSent(err ?? "ok");
  };

  return (
    <main className="screen">
      <Header title={<h1 className="h1">Profil</h1>} />

      {user ? (
        <div className="card" style={{ padding: 16 }}>
          <div className="mu small">Prihlásený správca</div>
          <b style={{ fontSize: "var(--fs-base)" }}>{user.email}</b>
          <p className="mu small" style={{ marginTop: 6 }}>Skupiny, ktoré založíš, uvidíš po prihlásení aj v iných zariadeniach.</p>
          <button className="btn soft block" style={{ marginTop: 12 }} onClick={() => void signOut()}>Odhlásiť sa</button>
        </div>
      ) : (
        <div className="card" style={{ padding: 16 }}>
          <b>Prihlásenie správcu</b>
          <p className="mu small" style={{ margin: "4px 0 10px" }}>
            Prihlásiť sa musí len ten, kto zakladá skupiny. Ostatní sa pripájajú odkazom a účet nepotrebujú. Pošleme ti odkaz na e-mail, heslo netreba.
          </p>
          {sent === "ok" ? (
            <div className="banner ok"><LogoMark anim="flip" tone="green" size={30} /><span>Odkaz je na ceste na {email}. Otvor ho v tomto zariadení.</span></div>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); void login(); }}>
              <div className="card" style={{ boxShadow: "none", background: "var(--bg)" }}>
                <div className="field">
                  <label htmlFor="p-mail">E-mail</label>
                  <input id="p-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="meno@example.com" autoComplete="email" />
                </div>
              </div>
              {sent && <div className="banner warn" style={{ marginTop: 8 }}><Icon name="alert" size={16} /> {sent}</div>}
              <button className="btn block" type="submit" style={{ marginTop: 10 }} disabled={busy || !/.+@.+\..+/.test(email)}>
                Poslať prihlasovací odkaz
              </button>
            </form>
          )}
        </div>
      )}

      <InstallCard />
      <TransferCard count={data.groups.filter((g) => g.token).length} />

      <div className="mu small" style={{ margin: "14px 4px 0" }}>
        Skupín v tomto zariadení: {data.groups.length}, transakcií: {data.transactions.length}.
      </div>
      <button
        className="btn red block"
        style={{ marginTop: 16 }}
        onClick={async () => {
          const n = pendingCount();
          const text = n
            ? `Na odoslanie ešte čaká ${plural(n, "zmena", "zmeny", "zmien")}. Ak dáta odstrániš teraz, tieto zmeny sa stratia.`
            : "Skupiny na serveri ostanú a vrátiš sa k nim odkazom.";
          if (await ask({ title: "Odstrániť dáta zo zariadenia?", text, yes: "Odstrániť dáta", danger: true })) {
            resetAll();
            router.push("/");
          }
        }}
      >
        Odstrániť dáta z tohto zariadenia
      </button>
    </main>
  );
}
