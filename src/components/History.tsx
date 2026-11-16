import Link from "next/link";
import { Icon, type IconName } from "./icons";
import { CATEGORY_COLORS } from "@/lib/categories";
import { GROUP_TONES, tint, toneIndex } from "@/lib/colors";
import { CATEGORIES, type CategoryId, type Group, type HistoryEvent } from "@/lib/types";
import { fmt, fmtDate, fmtDateTime, fmtWhen, unit } from "@/lib/format";

const catLabel = (id?: string | null) => CATEGORIES.find((c) => c.id === id)?.label ?? "Iné";

/** Čo sa pri úprave zmenilo (pred → po). */
function diffs(e: HistoryEvent, u: string): string[] {
  if (e.action !== "updated" || !e.before || !e.after) return [];
  const b = e.before;
  const a = e.after;
  const out: string[] = [];
  if (b.title !== a.title) out.push(`Názov: ${b.title} → ${a.title}`);
  if (b.amount !== a.amount) out.push(`Suma: ${fmt(b.amount ?? 0)} ${u} → ${fmt(a.amount ?? 0)} ${u}`);
  if (b.date !== a.date) out.push(`Dátum: ${fmtDate(b.date ?? "")} → ${fmtDate(a.date ?? "")}`);
  if ((b.category ?? "other") !== (a.category ?? "other") && a.type === "expense") out.push(`Kategória: ${catLabel(b.category)} → ${catLabel(a.category)}`);
  if ((b.note ?? "") !== (a.note ?? "")) out.push("Poznámka upravená");
  return out.length ? out : ["Zmenené delenie alebo platitelia"];
}

/** Jedna veta o udalosti, napr. „Jana pridala výdavok Večera · 48,50 €“. */
export function eventText(e: HistoryEvent, group: Group): string {
  const who = group.members.find((m) => m.id === e.author)?.name;
  const u = unit(group.currency);
  const subject = who ?? "Niekto";
  const snap = e.after ?? e.before;
  const label = snap?.category === "settlement" ? "vyrovnanie" : snap?.type === "transfer" ? "prevod" : "výdavok";
  const what = snap?.title ? `${label} ${snap.title}` : label;
  const amount = snap?.amount ? ` · ${fmt(snap.amount)} ${u}` : "";
  switch (e.action) {
    case "created": return `${subject} pridal(a) ${what}${amount}`;
    case "updated": return `${subject} upravil(a) ${what}${amount}`;
    case "deleted": return `${subject} zmazal(a) ${what}${amount}`;
    case "member_added": return `Pribudol člen ${e.after?.name ?? ""}`;
    case "member_removed": return `Odstránený člen ${e.before?.name ?? ""}`;
    case "member_renamed": return `Člen ${e.before?.name ?? ""} premenovaný na ${e.after?.name ?? ""}`;
  }
}

const ACTION: Record<"created" | "updated" | "deleted", { icon: IconName; label: string }> = {
  created: { icon: "plus", label: "Pridané" },
  updated: { icon: "edit", label: "Upravené" },
  deleted: { icon: "trash", label: "Zmazané" },
};

/**
 * Riadok záložky Aktivita: dlaždica kategórie ako v zozname výdavkov, odznak akcie (pridané, upravené, zmazané),
 * názov, kto a kde, zmena sumy a suma vpravo. Bez `href` sa riadok nedá otvoriť (napr. zmazaný výdavok).
 */
export function ActivityRow({ event: e, group, href, now }: { event: HistoryEvent; group: Group; href?: string; now?: Date }) {
  const snap = e.after ?? e.before;
  const isMember = e.action === "member_added" || e.action === "member_removed" || e.action === "member_renamed";
  const isSettlement = snap?.category === "settlement";
  const isTransfer = snap?.type === "transfer";
  const catId: CategoryId = snap?.category && snap.category !== "settlement" ? snap.category : "other";
  const cat = CATEGORIES.find((c) => c.id === catId);
  const who = group.members.find((m) => m.id === e.author)?.name;
  const lead = !isMember ? who : e.action === "member_added" ? "pridaný do skupiny" : e.action === "member_removed" ? "odstránený zo skupiny" : `premenovaný, predtým ${e.before?.name ?? ""}`.trim();
  const title = isMember
    ? `Člen ${snap?.name ?? ""}`.trim()
    : snap?.title || (isSettlement ? "Vyrovnanie" : isTransfer ? "Prevod" : "Výdavok");
  const action = isMember ? null : ACTION[e.action as keyof typeof ACTION];
  const u = unit(group.currency);
  const lines = diffs(e, u);

  let tile: { cls: string; style?: { background: string; color: string }; icon: IconName; size: number };
  if (isMember) tile = { cls: "e", icon: e.action === "member_added" ? "userplus" : e.action === "member_removed" ? "userminus" : "edit", size: 18 };
  else if (isSettlement) tile = { cls: "s", icon: "check2", size: 19 };
  else if (isTransfer) tile = { cls: "t", icon: "swap", size: 18 };
  else tile = { cls: "e", style: { background: tint(CATEGORY_COLORS[catId], 0.16), color: CATEGORY_COLORS[catId] }, icon: cat?.icon ?? "box", size: 18 };

  const cls = `rowi act${isSettlement && e.action !== "deleted" ? " settle" : ""}${e.action === "deleted" ? " gone" : ""}`;
  const body = (
    <>
      <div className={`ti ${tile.cls}`} style={tile.style} role={action ? "img" : undefined} aria-label={action?.label} title={action?.label}>
        <Icon name={tile.icon} size={tile.size} />
        {action && <span className={`act-bd ${e.action}`}><Icon name={action.icon} size={10} stroke={3} /></span>}
      </div>
      <div className="grow">
        <div className="ellip"><b>{title}</b></div>
        <div className="mu small clamp2">
          {lead && <>{lead} · </>}
          <i className="act-dot" style={{ background: GROUP_TONES[toneIndex(group)][1] }} />{group.name} · {fmtWhen(e.at, now)}
        </div>
        {lines.map((l) => <div key={l} className="act-df">{l}</div>)}
      </div>
      {snap?.amount ? <div className="amt">{fmt(snap.amount)} {u}</div> : null}
    </>
  );
  return href ? <Link href={href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>;
}

export function HistoryRow({ event, group, extra }: { event: HistoryEvent; group: Group; extra?: string }) {
  const lines = diffs(event, unit(group.currency));
  return (
    <div className="hist">
      <div>{eventText(event, group)}</div>
      {lines.map((l) => <div key={l} className="diff">{l}</div>)}
      <div className="mu small">{fmtDateTime(event.at)}{extra ? ` · ${extra}` : ""}</div>
    </div>
  );
}
