"use client";

import { useEffect, type CSSProperties } from "react";
import { Avatar, GroupPhoto } from "./ui";
import { GROUP_TONES, groupBanner, memberColor, toneIndex } from "@/lib/colors";
import { plural } from "@/lib/format";

const SHOWN = 6;
const PIECES = 16;

/** Ako dlho oslava trvá, kým sa otvorí nová skupina (pri obmedzenom pohybe len krátke potvrdenie). */
const duration = () => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 900 : 2100);

/**
 * Oslava po vytvorení skupiny: farba skupiny sa rozleje cez obrazovku, vyskočí dlaždica skupiny s fajkou,
 * rozletia sa konfety a postupne pribudnú členovia. Potom (alebo po ťuknutí) sa zavolá onDone.
 */
export function GroupCreated({ group, members, currency, onDone }: { group: { name: string; photo?: string; photoThumb?: number; color?: number }; members: string[]; currency: string; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, duration());
    return () => clearTimeout(t);
  }, [onDone]);

  const grp = { ...group, members: members.map((name, i) => ({ id: String(i), name })) };
  const light = GROUP_TONES[toneIndex(group)][0];
  const rest = members.length - SHOWN;

  return (
    <div className="gc" style={{ background: groupBanner(group) }} role="status" onClick={onDone}>
      <div className="gc-stage">
        <i className="gc-ring" />
        <i className="gc-ring r2" />
        {Array.from({ length: PIECES }, (_, i) => {
          // rovnomerne do kruhu, striedavo bližšie a ďalej, aby výbuch nepôsobil ako pravidelný kruh
          const a = (i / PIECES) * Math.PI * 2 + (i % 2) * 0.22;
          const d = 92 + ((i * 37) % 58);
          const style = {
            "--dx": `${Math.round(Math.cos(a) * d)}px`,
            "--dy": `${Math.round(Math.sin(a) * d)}px`,
            "--rot": `${(i * 67) % 360}deg`,
            background: i % 3 === 0 ? light : "#fff",
            animationDelay: `${0.42 + (i % 4) * 0.03}s`,
          } as CSSProperties;
          return <i key={i} className={`gc-bit${i % 2 ? " dot" : ""}`} style={style} />;
        })}
        <div className="gc-tile">
          <GroupPhoto group={group} size={112} />
          <span className="gc-check">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </span>
        </div>
      </div>
      <div className="gc-eyebrow">Skupina vytvorená</div>
      <b className="gc-name">{group.name}</b>
      <div className="gc-members" aria-hidden="true">
        {grp.members.slice(0, SHOWN).map((m, i) => (
          <span key={m.id} style={{ animationDelay: `${0.85 + i * 0.07}s` }}><Avatar name={m.name} color={memberColor(grp, m.id)} /></span>
        ))}
        {rest > 0 && <span style={{ animationDelay: `${0.85 + SHOWN * 0.07}s` }}><div className="av gc-more">+{rest}</div></span>}
      </div>
      <div className="gc-sub">{plural(members.length, "člen", "členovia", "členov")} · {currency}</div>
    </div>
  );
}
