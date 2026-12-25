"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/icons";
import { Header } from "@/components/ui";
import { pasteText } from "@/lib/clipboard";
import { S } from "@/lib/i18n";
import { isStandalone } from "@/lib/install";
import { parseInvite } from "@/lib/invite";
import { redeemInvite } from "@/lib/store";

const noop = () => () => {};

/** Pripojenie skupiny v appke: vloží sa odkaz na pozvánku (alebo prenosový kód z iného zariadenia). */
export default function JoinByCode() {
  const router = useRouter();
  const standalone = useSyncExternalStore(noop, isStandalone, () => false);
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [joined, setJoined] = useState(0);
  const canPaste = useSyncExternalStore(noop, () => !!navigator.clipboard?.readText, () => false);

  const submit = async (input = value) => {
    setError("");
    setBusy(true);
    try {
      const ids = await redeemInvite(input);
      if (ids.length === 1) router.replace(`/groups/${ids[0]}`);
      else {
        setJoined(ids.length);
        setTimeout(() => router.replace("/"), 1200);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : S.join.error);
      setBusy(false);
    }
  };

  const paste = async () => {
    const t = await pasteText();
    if (!t) return setError(S.join.pasteFailed);
    setValue(t.trim());
    if (parseInvite(t)) void submit(t);
  };

  return (
    <main className="screen form">
      <Header back="/" title={S.home.joinGroup} />
      <p className="mu" style={{ margin: "4px 4px 12px" }}>
        {S.join.text}
      </p>

      <form onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <div className="card">
          <div className="field">
            <label htmlFor="j-link">{S.join.link}</label>
            <input
              id="j-link"
              value={value}
              onChange={(e) => { setValue(e.target.value); setError(""); }}
              placeholder="https://…/join/…"
              inputMode="url"
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
            />
          </div>
        </div>
        {error && <div className="banner warn" style={{ marginTop: 10 }} role="alert"><Icon name="alert" size={16} /> {error}</div>}
        {joined > 0 && <div className="banner ok" style={{ marginTop: 10 }} role="status"><Icon name="check" size={16} /> {S.join.joined(joined)}</div>}
        {canPaste && !value.trim() ? (
          <button className="btn block lg" type="button" style={{ marginTop: 12 }} disabled={busy} onClick={() => void paste()}>
            {busy ? S.join.joining : S.join.paste}
          </button>
        ) : (
          <button className="btn block lg" type="submit" style={{ marginTop: 12 }} disabled={busy || !value.trim()}>
            {busy ? S.join.joining : S.join.submit}
          </button>
        )}
      </form>

      <div className="card" style={{ padding: 14, marginTop: 18 }}>
        <b>{standalone ? S.join.inBrowser : S.join.inOther}</b>
        <p className="mu small" style={{ marginTop: 4 }}>
          {standalone ? S.join.inBrowserText : S.join.inOtherText}
        </p>
      </div>
    </main>
  );
}
