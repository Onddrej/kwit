"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { AddMenu } from "./AddMenu";
import { Icon, type IconName } from "./icons";
import { LogoMark } from "./Logo";
import { useUser } from "@/lib/auth";
import { useDemo } from "./DemoBar";
import { categoryOf, findCategory, groupCategories } from "@/lib/categories";
import { CategoryIcon } from "./CategoryIcon";
import { groupBanner, groupTile, tint } from "@/lib/colors";
import { S } from "@/lib/i18n";
import { txTitle } from "@/lib/i18n/stored";
import { useData } from "@/lib/store";
import { fmt, fmtDate, unit } from "@/lib/format";
import { sortGroups } from "@/lib/groupOrder";
import { useGroupOrder } from "@/lib/groupOrderStore";
import { getRecentGroups } from "@/lib/recentGroups";
import { type Category, type Cents, type Group, type Member, type Transaction } from "@/lib/types";

export function Avatar({ name, accent, small, large, color }: { name: string; accent?: boolean; small?: boolean; large?: boolean; color?: string }) {
  return (
    <div className={`av${small ? " sm" : ""}${large ? " lg" : ""}${accent && !color ? " ac" : ""}`} style={color ? { background: `color-mix(in srgb, ${color} 16%, #fff)`, color } : undefined}>{name.trim().charAt(0).toUpperCase() || "?"}
    </div>
  );
}

/** Štvorcová miniatúra skupiny: výrez z obálky na mieste, ktoré si správca vybral pri orezaní (photoThumb). */
export function GroupPhoto({ group, size = 40 }: { group: Pick<Group, "name" | "photo" | "photoThumb" | "color">; size?: number }) {
  return (
    <div className="gphoto" style={{ width: size, height: size, fontSize: Math.round(size * 0.42), ...(group.photo ? {} : { background: groupTile(group), color: "#fff" }) }}>
      {group.photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- lokálna data URL, next/image tu nič neprinesie
        <img src={group.photo} alt="" style={group.photoThumb !== undefined ? { objectPosition: `${group.photoThumb}% 50%` } : undefined} />
      ) : (
        group.name.trim().charAt(0).toUpperCase() || "?"
      )}
    </div>
  );
}

/** Veľká obálka skupiny s fotkou, názvom a tlačidlami cez fotku. */
export function GroupCover({ group, subtitle, back, right }: { group: Pick<Group, "name" | "photo" | "color">; subtitle: string; back: string; right?: ReactNode }) {
  return (
    <div className="cover" style={group.photo ? undefined : { background: groupBanner(group) }}>
      {group.photo && (
        // eslint-disable-next-line @next/next/no-img-element -- data URL
        <img src={group.photo} alt="" />
      )}
      <Link className="cover-btn cl" href={back} aria-label={S.back}>
        <Icon name="back" />
      </Link>
      {right && <div className="cover-btn cr">{right}</div>}
      <div className="cover-title">
        <b>{group.name}</b>
        <small>{subtitle}</small>
      </div>
    </div>
  );
}

export function Header({ title, back, right, left }: { title?: ReactNode; back?: string | true; right?: ReactNode; left?: ReactNode }) {
  const router = useRouter();
  return (
    <div className="hdr">
      <div className="hdr-left">
        {back === true ? (
          <button className="icon-btn" onClick={() => router.back()} aria-label={S.back}>
            <Icon name="back" />
          </button>
        ) : back ? (
          <Link className="icon-btn" href={back} aria-label={S.back}>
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

export function BottomNav({ active, groupId }: { active: "groups" | "activity" | "trips" | "profile"; groupId?: string }) {
  const router = useRouter();
  const { user } = useUser();
  const demo = useDemo();
  const data = useData();
  const order = useGroupOrder();
  const meGroup = data?.groups.find((g) => g.meId);
  const meName = meGroup?.members.find((m) => m.id === meGroup.meId)?.name ?? user?.email?.split("@")[0] ?? "";
  // skratka N: nový výdavok v otvorenej alebo naposledy použitej skupine (len mimo písacích polí)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "n" || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (document.querySelector(".pop")) return;
      const groups = sortGroups(data?.groups ?? [], order).filter((g) => !g.archived);
      const target = groups.find((g) => g.id === groupId) ?? groups.find((g) => g.id === getRecentGroups()[0]) ?? groups[0];
      if (!target) return;
      e.preventDefault();
      router.push(`/groups/${target.id}/tx/new`);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [data, groupId, order, router]);
  const item = (key: typeof active, href: string, icon: IconName, label: string) => (
    <Link href={href} data-k={key} className={active === key ? "on" : ""}>
      <Icon name={icon} />
      {label}
    </Link>
  );
  return (
    <nav className="nav" aria-label={S.nav.label}>
      <Link href="/" className="nav-logo lg-hoverbox" aria-label={S.nav.home}>
        <LogoMark tile anim="hover" size={36} />
        <span>kwit</span>
      </Link>
      <div className="nav-label l1">{S.nav.menu}</div>
      {item("groups", "/", "home", S.nav.groups)}
      {item("activity", "/activity", "act", S.nav.activity)}
      <AddMenu groupId={groupId} />
      {item("trips", "/trips", "trip", S.nav.trips)}
      <div className="nav-label l2">{S.nav.personal}</div>
      {item("profile", "/profile", "user", S.nav.profile)}
      {user?.email && !demo && (
        <div className="nav-user">
          <div className="av warm">{meName.trim().charAt(0).toUpperCase() || "?"}</div>
          <div><b>{meName}</b><span>{user.email}</span></div>
        </div>
      )}
    </nav>
  );
}

/** Riadok transakcie. So `share` je hlavnou sumou vpravo podiel člena a celková suma je malým pod ním. */
export function TxRow({ tx, members, currency, href, extra, share, categories = groupCategories() }: { tx: Transaction; members: Member[]; currency: string; href: string; extra?: ReactNode; share?: Cents; categories?: readonly Category[] }) {
  const u = unit(currency);
  const name = (id: string) => members.find((m) => m.id === id)?.name ?? "?";
  const isTransfer = tx.type === "transfer";
  const payers = tx.payers.map((p) => name(p.memberId)).join(", ");
  const isSettlement = tx.category === "settlement";
  const cat = findCategory(categories, categoryOf(tx, categories));
  return (
    <Link href={href} className={`rowi${isSettlement ? " settle" : ""}`}>
      <div
        className={`ti ${isSettlement ? "s" : isTransfer ? "t" : "e"}`}
        style={!isTransfer ? { background: tint(cat.color, 0.16), color: cat.color } : undefined}
        title={isSettlement ? S.settlement : isTransfer ? S.transfer : cat.label}>
        {isSettlement ? <Icon name="check2" size={19} /> : isTransfer ? <Icon name="swap" size={18} /> : <CategoryIcon name={cat.icon} size={18} />}
      </div>
      <div className="grow">
        <div className="tx-head"><b className="clamp2">{txTitle(tx)}</b>{tx.pending && <span className="tag wait">{S.tx.waiting}</span>}</div>
        <div className="mu small clamp2">
          {isSettlement ? S.settlement : isTransfer ? S.transfer : `${cat.label} · ${S.tx.paidBy(payers)}`} · {fmtDate(tx.date)}
          {extra}
        </div>
        {tx.note && <span className="note">{tx.note}</span>}
      </div>
      {share === undefined ? (
        <div className="amt">{fmt(tx.amount)} {u}</div>
      ) : (
        <div className="amtcol">
          <em>{S.tx.yourShare}</em>
          <span className="amt">{fmt(share)} {u}</span>
          <small className="tn">{S.tx.ofTotal(`${fmt(tx.amount)} ${u}`)}</small>
        </div>
      )}
    </Link>
  );
}

export function Loading() {
  return (
    <div className="screen loadscreen" aria-busy="true">
      <LogoMark anim="load" tone="green" size={64} />
    </div>
  );
}
