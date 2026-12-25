"use client";

import { Icon } from "@/components/icons";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useDemo } from "@/components/DemoBar";
import { InstallCard } from "@/components/InstallCard";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { TransferCard } from "@/components/TransferCard";
import { LogoMark } from "@/components/Logo";
import { Header, Loading } from "@/components/ui";
import { ask } from "@/lib/ask";
import { sendLoginLink, signOut, useUser } from "@/lib/auth";
import { exitDemo } from "@/lib/demo";
import { S } from "@/lib/i18n";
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
        <Header title={<h1 className="h1">{S.nav.profile}</h1>} />
        <div className="card empty">
          <p className="mu">{S.demo.profile}</p>
          <button className="btn" onClick={() => exitDemo("/profile")}>{S.demo.endLong}</button>
        </div>
        <LanguageSwitch />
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
      <Header title={<h1 className="h1">{S.nav.profile}</h1>} />

      {user ? (
        <div className="card" style={{ padding: 16 }}>
          <div className="mu small">{S.profile.signedIn}</div>
          <b style={{ fontSize: "var(--fs-base)" }}>{user.email}</b>
          <p className="mu small" style={{ marginTop: 6 }}>{S.profile.signedInText}</p>
          <button className="btn soft block" style={{ marginTop: 12 }} onClick={() => void signOut()}>{S.profile.signOut}</button>
        </div>
      ) : (
        <div className="card" style={{ padding: 16 }}>
          <b>{S.profile.login}</b>
          <p className="mu small" style={{ margin: "4px 0 10px" }}>
            {S.profile.loginText}
          </p>
          {sent === "ok" ? (
            <div className="banner ok"><LogoMark anim="flip" tone="green" size={30} /><span>{S.profile.sent(email)}</span></div>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); void login(); }}>
              <div className="card" style={{ boxShadow: "none", background: "var(--bg)" }}>
                <div className="field">
                  <label htmlFor="p-mail">{S.profile.email}</label>
                  <input id="p-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={S.profile.emailPlaceholder} autoComplete="email" />
                </div>
              </div>
              {sent && <div className="banner warn" style={{ marginTop: 8 }}><Icon name="alert" size={16} /> {sent}</div>}
              <button className="btn block" type="submit" style={{ marginTop: 10 }} disabled={busy || !/.+@.+\..+/.test(email)}>
                {S.profile.send}
              </button>
            </form>
          )}
        </div>
      )}

      <LanguageSwitch />
      <InstallCard />
      <TransferCard count={data.groups.filter((g) => g.token).length} />

      <div className="mu small" style={{ margin: "14px 4px 0" }}>
        {S.profile.counts(data.groups.length, data.transactions.length)}
      </div>
      <button
        className="btn red block"
        style={{ marginTop: 16 }}
        onClick={async () => {
          const n = pendingCount();
          const text = n ? S.profile.wipePending(n) : S.profile.wipeText;
          if (await ask({ title: S.profile.wipeTitle, text, yes: S.profile.wipeYes, danger: true })) {
            resetAll();
            router.push("/");
          }
        }}
      >
        {S.profile.wipe}
      </button>
    </main>
  );
}
