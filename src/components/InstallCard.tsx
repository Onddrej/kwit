"use client";

import { useState, useSyncExternalStore } from "react";
import { detectPlatform, isStandalone, promptInstall, useCanInstall, type Platform } from "@/lib/install";
import { Icon } from "./icons";

export const INSTALL_STEPS: Record<Platform, { label: string; steps: string[] }> = {
  ios: {
    label: "iPhone a iPad",
    steps: ["Otvor Kwit v Safari.", "Ťukni na tlačidlo Zdieľať (štvorec so šípkou nahor).", "Vyber Pridať na plochu a potvrď."],
  },
  android: {
    label: "Android",
    steps: ["Otvor Kwit v Chrome.", "Ťukni na menu (tri bodky vpravo hore).", "Vyber Inštalovať aplikáciu alebo Pridať na plochu."],
  },
  desktop: {
    label: "Počítač",
    steps: ["Otvor Kwit v Chrome alebo Edge.", "Klikni na ikonu inštalácie vpravo v adresnom riadku.", "Potvrď Nainštalovať. V Safari na Macu: Súbor, Pridať do Docku."],
  },
};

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
        <Icon name="check" size={16} /> Kwit beží ako nainštalovaná aplikácia.
      </div>
    );
  }

  const info = INSTALL_STEPS[platform];
  return (
    <div className="card install" style={{ marginTop: 12 }}>
      <div className="install-head">
        <div className="install-ico"><Icon name="down" size={20} /></div>
        <div className="grow">
          <b>Nainštaluj si aplikáciu</b>
          <div className="mu small">Otvára sa ako bežná appka, bez prehliadača, a funguje aj offline.</div>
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
          Nainštalovať
        </button>
      ) : (
        <>
          <div className="install-tag">{info.label}</div>
          <ol className="install-steps">
            {info.steps.map((s, i) => (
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
