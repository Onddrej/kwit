"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Icon, type IconName } from "./icons";
import { fmt, fmtDate } from "@/lib/format";
import { CATEGORIES, type Group, type Member, type Transaction } from "@/lib/types";

export function Avatar({ name, accent, small }: { name: string; accent?: boolean; small?: boolean }) {
  return <div className={`av${small ? " sm" : ""}${accent ? " ac" : ""}`}>{name.trim().charAt(0).toUpperCase() || "?"}</div>;
}

export function GroupPhoto({ group, size = 40 }: { group: Pick<Group, "name" | "photo">; size?: number }) {
  return (
    <div className="gphoto" style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}>
      {group.photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- lokálna data URL, next/image tu nič neprinesie
        <img src={group.photo} alt="" />
      ) : (
        group.name.trim().charAt(0).toUpperCase() || "?"
      )}
    </div>
  );
}

export function Header({ title, back, right, left }: { title?: ReactNode; back?: string | true; right?: ReactNode; left?: ReactNode }) {
  const router = useRouter();
  return (
    <div className="hdr">
      <div className="hdr-left">
        {back === true ? (
          <button className="icon-btn" onClick={() => router.back()} aria-label="Späť">
            <Icon name="back" />
          </button>
        ) : back ? (
          <Link className="icon-btn" href={back} aria-label="Späť">
            <Icon name="back" />
          </Link>
        ) : null}
        {left}
        {typeof title === "string" ? <div className="hdr-title">{title}</div> : title}
      </div>
      {right ?? <span style={{ width: 44 }} />}
    </div>
  );
}

export function BottomNav({ active, plusHref }: { active: "groups" | "activity" | "trips" | "profile"; plusHref: string }) {
  const item = (key: typeof active, href: string, icon: IconName, label: string) => (
    <Link href={href} className={active === key ? "on" : ""}>
      <Icon name={icon} />
      {label}
    </Link>
  );
  return (
    <nav className="nav" aria-label="Hlavná navigácia">
      {item("groups", "/", "home", "Skupiny")}
      {item("activity", "/activity", "act", "Aktivita")}
      <Link href={plusHref} className="fab" aria-label="Pridať">
        <Icon name="plus" />
      </Link>
      {item("trips", "/trips", "trip", "Výlety")}
      {item("profile", "/profile", "user", "Profil")}
    </nav>
  );
}

export function TxRow({ tx, members, href, extra }: { tx: Transaction; members: Member[]; href: string; extra?: ReactNode }) {
  const name = (id: string) => members.find((m) => m.id === id)?.name ?? "?";
  const isTransfer = tx.type === "transfer";
  const payers = tx.payers.map((p) => name(p.memberId)).join(", ");
  const isSettlement = tx.category === "settlement";
  const cat = CATEGORIES.find((c) => c.id === (tx.category ?? "other"));
  return (
    <Link href={href} className="rowi">
      <div className={`ti ${isSettlement ? "s" : isTransfer ? "t" : "e"}`} title={isSettlement ? "Vyrovnanie" : isTransfer ? "Prevod" : cat?.label}>
        {isSettlement ? <Icon name="check2" size={19} /> : isTransfer ? <Icon name="swap" size={17} /> : <span aria-hidden="true" style={{ fontSize: 17 }}>{cat?.icon}</span>}
      </div>
      <div className="grow">
        <b>{tx.title}</b>{isSettlement && <span className="tag">vyrovnanie</span>}
        <div className="mu small">
          {isSettlement ? "Vyrovnanie" : isTransfer ? "Prevod" : `${cat?.label} · platil ${payers}`} · {fmtDate(tx.date)}
          {extra}
        </div>
        {tx.note && <span className="note">{tx.note}</span>}
      </div>
      <div className="amt">{fmt(tx.amount)} €</div>
    </Link>
  );
}

export function Loading() {
  return <div className="screen" aria-busy="true" />;
}
