"use client";

import { useState, useSyncExternalStore } from "react";
import { S } from "@/lib/i18n";
import { detectPlatform, isStandalone, promptInstall, useCanInstall, type Platform } from "@/lib/install";
import { Icon } from "./icons";

const noop = () => () => {};

/** Karta „Nainštaluj si aplikáciu“: tlačidlo, ak to prehliadač vie, inak návod podľa zariadenia. */
export function InstallCard() {
  const canInstall = useCanInstall();
  const platform = useSyncExternalStore<Platform | null>(noop, detectPlatform, () => null);
  const installed = useSyncExternalStore(noop, isStandalone, () => false);
  const [declined, setDeclined] = useState(false);

  if (!platform) return null;
  if (installed) {
    return (
      <div className="banner ok" style={{ marginTop: 12 }} role="status">
        <Icon name="check" size={16} /> {S.install.running}
      </div>
    );
  }

  return (
    <div className="card install" style={{ marginTop: 12 }}>
      <div className="install-head">
        <div className="install-ico"><Icon name="down" size={20} /></div>
        <div className="grow">
          <b>{S.install.cardTitle}</b>
          <div className="mu small">{S.install.cardText}</div>
        </div>
      </div>
      {canInstall && !declined ? (
        <button
          className="btn block"
          style={{ marginTop: 12 }}
          onClick={async () => {
            const ok = await promptInstall();
            if (!ok) setDeclined(true);
          }}
        >
          {S.install.install}
        </button>
      ) : (
        <>
          <div className="install-tag">{S.install.devices[platform]}</div>
          <ol className="install-steps">
            {S.install.steps[platform].map((s, i) => (
              <li key={s}>
                <span className="install-n">{i + 1}</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
