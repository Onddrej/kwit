import Link from "next/link";
import { Icon, type IconName } from "./icons";
import { CategoryIcon } from "./CategoryIcon";
import { categoryChanges, categoryOf, DEFAULT_CATEGORIES, findCategory, groupCategories } from "@/lib/categories";
import { GROUP_TONES, tint, toneIndex } from "@/lib/colors";
import { S } from "@/lib/i18n";
import { txTitle } from "@/lib/i18n/stored";
import type { Group, HistoryEvent } from "@/lib/types";
import { fmt, fmtDate, fmtDateTime, fmtWhen, unit } from "@/lib/format";
import { shortIban } from "@/lib/iban";

/** Čo sa pri úprave zmenilo (pred → po). */
function diffs(e: HistoryEvent, u: string, group: Group): string[] {
  if (e.action === "categories_updated") return categoryChanges(e.before?.categories ?? DEFAULT_CATEGORIES, e.after?.categories ?? DEFAULT_CATEGORIES, e.after?.moved);
  if (e.action !== "updated" || !e.before || !e.after) return [];
  const cats = groupCategories(group);
  const catLabel = (id?: string | null) => findCategory(cats, categoryOf({ category: id ?? undefined }, cats)).label;
  const b = e.before;
  const a = e.after;
  const out: string[] = [];
  if (b.title !== a.title) out.push(S.history.titleChange(b.title ?? "", a.title ?? ""));
  if (b.amount !== a.amount) out.push(S.history.amountChange(`${fmt(b.amount ?? 0)} ${u}`, `${fmt(a.amount ?? 0)} ${u}`));
  if (b.date !== a.date) out.push(S.history.dateChange(fmtDate(b.date ?? ""), fmtDate(a.date ?? "")));
  if ((b.category ?? "other") !== (a.category ?? "other") && a.type === "expense") out.push(S.history.categoryChange(catLabel(b.category), catLabel(a.category)));
  if ((b.note ?? "") !== (a.note ?? "")) out.push(S.history.noteChange);
  return out.length ? out : [S.history.splitChange];
}

const snapTitle = (snap: HistoryEvent["after"]) => (snap?.type ? txTitle({ type: snap.type, title: snap.title ?? "" }) : snap?.title ?? "");

/** Jedna veta o udalosti, napr. „Jana pridala výdavok Večera · 48,50 €“. */
export function eventText(e: HistoryEvent, group: Group): string {
  const who = group.members.find((m) => m.id === e.author)?.name;
  const u = unit(group.currency);
  const subject = who ?? S.someone;
  const snap = e.after ?? e.before;
  const kind = snap?.category === "settlement" ? "settlement" : snap?.type === "transfer" || snap?.type === "withdrawal" ? snap.type : "expense";
  const label = S.history.kind[kind];
  const what = `${snap?.title ? S.history.what(label, snapTitle(snap)) : label}`;
  const amount = snap?.amount ? ` · ${fmt(snap.amount)} ${u}` : "";
  switch (e.action) {
    case "created": return S.history.created(subject, what) + amount;
    case "updated": return S.history.updated(subject, what) + amount;
    case "deleted": return S.history.deleted(subject, what) + amount;
    case "member_added": return S.history.memberAdded(e.after?.name ?? "");
    case "member_removed": return S.history.memberRemoved(e.before?.name ?? "");
    case "member_renamed": return S.history.memberRenamed(e.before?.name ?? "", e.after?.name ?? "");
    case "member_iban_changed": {
      const said = !e.after?.iban ? S.history.ibanRemoved : e.before?.iban ? S.history.ibanChanged : S.history.ibanAdded;
      return said(subject, e.after?.name ?? e.before?.name ?? "");
    }
    case "categories_updated": return S.history.categories(subject);
  }
}

const ACTION_ICON: Record<"created" | "updated" | "deleted", IconName> = { created: "plus", updated: "edit", deleted: "trash" };

/**
 * Riadok záložky Aktivita: dlaždica kategórie ako v zozname výdavkov, odznak akcie (pridané, upravené, zmazané),
 * názov, kto a kde, zmena sumy a suma vpravo. Bez `href` sa riadok nedá otvoriť (napr. zmazaný výdavok).
 */
export function ActivityRow({ event: e, group, href, now }: { event: HistoryEvent; group: Group; href?: string; now?: Date }) {
  const snap = e.after ?? e.before;
  const isCats = e.action === "categories_updated";
  const isIban = e.action === "member_iban_changed";
  const isMember = e.action === "member_added" || e.action === "member_removed" || e.action === "member_renamed" || isIban;
  const isSettlement = snap?.category === "settlement";
  const isTransfer = snap?.type === "transfer";
  const isCash = snap?.type === "withdrawal";
  const cats = groupCategories(group);
  const cat = findCategory(cats, categoryOf({ category: snap?.category ?? undefined }, cats));
  const who = group.members.find((m) => m.id === e.author)?.name;
  const ibanLine = (v?: string | null) => (v ? shortIban(v) : S.history.noIban);
  const lead = isCats ? (who ? S.history.adminOf(who) : S.history.admin) : isIban ? `${who ?? S.someone} · IBAN ${ibanLine(e.before?.iban)} → ${ibanLine(e.after?.iban)}` : !isMember ? who : e.action === "member_added" ? S.history.addedToGroup : e.action === "member_removed" ? S.history.removedFromGroup : S.history.renamedFrom(e.before?.name ?? "").trim();
  const title = isCats
    ? S.history.categoriesTitle
    : isMember
    ? S.history.memberTitle(snap?.name ?? "").trim()
    : snapTitle(snap) || (isSettlement ? S.settlement : isTransfer ? S.transfer : isCash ? S.withdrawal : S.expense);
  const act = e.action as keyof typeof ACTION_ICON;
  const action = isMember || isCats ? null : { icon: ACTION_ICON[act], label: S.history.action[act] };
  const u = unit(group.currency);
  const lines = diffs(e, u, group);

  let tile: { cls: string; style?: { background: string; color: string }; icon?: IconName; catIcon?: string; size: number };
  if (isCats) tile = { cls: "e", icon: "settings", size: 18 };
  else if (isIban) tile = { cls: "e", icon: "bank", size: 18 };
  else if (isMember) tile = { cls: "e", icon: e.action === "member_added" ? "userplus" : e.action === "member_removed" ? "userminus" : "edit", size: 18 };
  else if (isSettlement) tile = { cls: "s", icon: "check2", size: 19 };
  else if (isTransfer) tile = { cls: "t", icon: "swap", size: 18 };
  else if (isCash) tile = { cls: "t", icon: "cash", size: 18 };
  else tile = { cls: "e", style: { background: tint(cat.color, 0.16), color: cat.color }, catIcon: cat.icon, size: 18 };

  const cls = `rowi act${isSettlement && e.action !== "deleted" ? " settle" : ""}${e.action === "deleted" ? " gone" : ""}`;
  const body = (
    <>
      <div className={`ti ${tile.cls}`} style={tile.style} role={action ? "img" : undefined} aria-label={action?.label} title={action?.label}>
        {tile.catIcon ? <CategoryIcon name={tile.catIcon} size={tile.size} /> : <Icon name={tile.icon ?? "box"} size={tile.size} />}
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
  const lines = diffs(event, unit(group.currency), group);
  return (
    <div className="hist">
      <div>{eventText(event, group)}</div>
      {lines.map((l) => <div key={l} className="diff">{l}</div>)}
      <div className="mu small">{fmtDateTime(event.at)}{extra ? ` · ${extra}` : ""}</div>
    </div>
  );
}
