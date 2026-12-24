import { useId, type CSSProperties, type ReactNode } from "react";
import { euro, pick, type Lang } from "@/lib/landing";

/** Malé stavebné prvky produktovej stránky. Sumy a mená v ukážkach sú vymyslené. */

type L = { lang: Lang };

/** Minca z loga. anim: join = polovice sa spoja, float = pomaly sa rozchádzajú, done = spojí sa a potvrdí fajkou. */
export function Coin({ size, tile = true, anim, delay = "", fill = "#fff" }: { size: number; tile?: boolean; anim?: "join" | "float" | "done"; delay?: string; fill?: string }) {
  const id = `lp${useId().replace(/\W/g, "")}`;
  return (
    <svg className={`lp-coin ${anim ? `lp-${anim}` : ""} ${delay}`} width={size} height={size} viewBox="0 0 512 512" aria-hidden="true">
      <defs><clipPath id={id}><circle cx="256" cy="256" r="145" /></clipPath></defs>
      {tile && <rect width="512" height="512" rx="148" fill="#1b8f67" />}
      <g className="lp-l"><g clipPath={`url(#${id})`}><polygon fill={fill} points="404,-92 108,604 -100,604 -100,-92" /></g></g>
      <g className="lp-r"><g clipPath={`url(#${id})`}><polygon fill={fill} points="404,-92 108,604 700,604 700,-92" /></g></g>
      {anim === "done" && (
        <>
          <circle className="lp-ring" cx="256" cy="256" r="145" fill="none" stroke="#fff" strokeWidth="14" />
          <path className="lp-chk" pathLength="1" d="M196 262l46 46 78-92" fill="none" stroke="#1b8f67" strokeWidth="30" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}

const PATHS = {
  check: ["M5 12l5 5 9-10"],
  github: ["M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"],
  arrow: ["M5 12h14M13 6l6 6-6 6"],
  user: ["M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z", "M4 21c1-4 4.5-6 8-6s7 2 8 6"],
  users: ["M9 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z", "M2.5 20c.8-3.5 3.5-5 6.5-5s5.7 1.5 6.5 5M16 4.8a3.5 3.5 0 0 1 0 6.4M18 15.3c1.8.7 3 2.2 3.5 4.7"],
  clock: ["M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z", "M12 7v5l3 2"],
  qr: ["M4.5 3h4A1.5 1.5 0 0 1 10 4.5v4A1.5 1.5 0 0 1 8.5 10h-4A1.5 1.5 0 0 1 3 8.5v-4A1.5 1.5 0 0 1 4.5 3z", "M15.5 3h4A1.5 1.5 0 0 1 21 4.5v4a1.5 1.5 0 0 1-1.5 1.5h-4A1.5 1.5 0 0 1 14 8.5v-4A1.5 1.5 0 0 1 15.5 3z", "M4.5 14h4a1.5 1.5 0 0 1 1.5 1.5v4A1.5 1.5 0 0 1 8.5 21h-4A1.5 1.5 0 0 1 3 19.5v-4A1.5 1.5 0 0 1 4.5 14z", "M14 14h3v3M21 14v7h-7"],
  cash: ["M5 6h14a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 19 18H5a2.5 2.5 0 0 1-2.5-2.5v-7A2.5 2.5 0 0 1 5 6z", "M12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z"],
};

export function Ico({ name, size = 20, width = 2.2, color = "currentColor", className }: { name: keyof typeof PATHS; size?: number; width?: number; color?: string; className?: string }) {
  return (
    <svg className={`lp-ico ${className ?? ""}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" stroke={color} strokeWidth={width}>
      {PATHS[name].map((d) => <path key={d} pathLength={className?.includes("lp-draw") ? 1 : undefined} d={d} />)}
    </svg>
  );
}

/** Konfety; smery letu sú v CSS. */
export const Confetti = ({ delay, loop }: { delay: string; loop?: number }) => (
  <span className={`lp-bits ${delay}`} data-loop={loop} aria-hidden="true">{Array.from({ length: 18 }, (_, i) => <i key={i} />)}</span>
);

const COLORS = { J: ["var(--ac-bg)", "var(--ac-dk)"], P: ["#f2c38c", "#624321"], M: ["#ece2f7", "#6a3fa0"], T: ["#dde8fb", "#2b58a6"] };
export type Initial = keyof typeof COLORS;
export const Avatar = ({ who, size = 32 }: { who: Initial; size?: number }) => (
  <span className="lp-av" aria-hidden="true" style={{ width: size, height: size, background: COLORS[who][0], color: COLORS[who][1], fontSize: Math.round(size * 0.41) }}>{who}</span>
);

export const Phone = ({ className, children, ...rest }: { className: string; children: ReactNode; role?: string; "aria-label"?: string; "aria-live"?: "polite" | "off" }) => (
  <div className={`lp-phone ${className}`} {...rest}>{children}</div>
);

export const Brand = ({ coin, text, anim }: { coin: number; text: number; anim?: "join" }) => (
  <span className="lp-brand" style={{ fontSize: text }}><Coin size={coin} anim={anim} />kwit</span>
);

export function Balance({ lang }: L) {
  const t = pick(lang);
  return (
    <div className="lp-balance">
      <div>{t("Tvoj celkový zostatok", "Your total balance")}</div>
      <div className="lp-balance-sum" data-cnt="100">{euro(37465, lang, "+")}</div>
      <div className="lp-between">
        <div>{t("Dlhujú ti", "You are owed")}<b>{euro(37465, lang)}</b></div>
        <div>{t("Ty dlžíš", "You owe")}<b>{euro(0, lang)}</b></div>
      </div>
    </div>
  );
}

export function Groups({ lang }: L) {
  const t = pick(lang);
  const rows = [
    { l: "M", bg: "#f9e3c9", fg: "#8a4f12", name: t("Maroko 2026", "Morocco 2026"), sub: t("12 transakcií", "12 entries"), sum: euro(6060, lang, "+") },
    { l: "B", bg: "#dde8fb", fg: "#2b58a6", name: t("Byt Brno", "Brno flat"), sub: t("5 transakcií", "5 entries"), sum: euro(31405, lang, "+") },
    { l: "O", bg: "#ece2f7", fg: "#6a3fa0", name: t("Obedy v práci", "Office lunches"), sub: t("31 transakcií", "31 entries"), sum: null },
  ];
  return (
    <div className="lp-rows lp-stag d2">
      {rows.map((r) => (
        <div key={r.l}>
          <span className="lp-gphoto" style={{ background: r.bg, color: r.fg }}>{r.l}</span>
          <span className="lp-grow"><b>{r.name}</b><small>{r.sub}</small></span>
          <span className={`lp-pill${r.sum ? "" : " zero"}`}>{r.sum ?? t("vyrovnané", "settled")}</span>
        </div>
      ))}
    </div>
  );
}

export const Label = ({ children, right }: { children: string; right?: string }) => <div className="lp-between lp-label"><b>{children}</b><span>{right}</span></div>;

/** Bubliny zostatkov; veľkosti a polohy (v %) sú dané pre ukážku troch ľudí. */
export function Bubbles({ lang, small }: L & { small?: boolean }) {
  const rows = [
    { name: "Jana", sum: euro(6060, lang, "+"), x: 8, y: 14, s: small ? 118 : 122 },
    { name: "Mia", sum: euro(4210, lang, "−"), x: 58, y: 8, s: 88 },
    { name: "Peter", sum: euro(1850, lang, "−"), x: 52, y: 58, s: small ? 66 : 68 },
  ];
  return rows.map((b, i) => (
    <div key={b.name} className={`lp-bub lp-bubble${i ? " neg" : ""}`} style={{ left: `${b.x}%`, top: `${b.y}%`, width: b.s, height: b.s, fontSize: b.s > 90 ? 13 : 11.5 }}>
      <b>{b.name}</b><span>{b.sum}</span>
    </div>
  ));
}

export const Check = ({ children }: { children: ReactNode }) => (
  <li><span className="lp-badge"><Ico name="check" size={18} width={2.8} color="var(--ac)" /></span><span>{children}</span></li>
);

export const Section = ({ id, children }: { id?: string; children: ReactNode }) => <section id={id} className="lp-sec">{children}</section>;
export const Card = ({ className = "", style, children }: { className?: string; style?: CSSProperties; children: ReactNode }) => <article data-rv className={`lp-card lp-in ${className}`} style={style}>{children}</article>;
