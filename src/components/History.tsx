import { CATEGORIES, type Group, type HistoryEvent } from "@/lib/types";
import { fmt, fmtDate, fmtDateTime } from "@/lib/format";

const catLabel = (id?: string | null) => CATEGORIES.find((c) => c.id === id)?.label ?? "Iné";

/** Čo sa pri úprave zmenilo (pred → po). */
function diffs(e: HistoryEvent): string[] {
  if (e.action !== "updated" || !e.before || !e.after) return [];
  const b = e.before;
  const a = e.after;
  const out: string[] = [];
  if (b.title !== a.title) out.push(`Názov: ${b.title} → ${a.title}`);
  if (b.amount !== a.amount) out.push(`Suma: ${fmt(b.amount ?? 0)} € → ${fmt(a.amount ?? 0)} €`);
  if (b.date !== a.date) out.push(`Dátum: ${fmtDate(b.date ?? "")} → ${fmtDate(a.date ?? "")}`);
  if ((b.category ?? "other") !== (a.category ?? "other") && a.type === "expense") out.push(`Kategória: ${catLabel(b.category)} → ${catLabel(a.category)}`);
  if ((b.note ?? "") !== (a.note ?? "")) out.push("Poznámka upravená");
  return out.length ? out : ["Zmenené delenie alebo platitelia"];
}

/** Jedna veta o udalosti, napr. „Jana pridala výdavok Večera · 48,50 €“. */
export function eventText(e: HistoryEvent, group: Group): string {
  const who = group.members.find((m) => m.id === e.author)?.name;
  const subject = who ?? "Niekto";
  const snap = e.after ?? e.before;
  const label = snap?.category === "settlement" ? "vyrovnanie" : snap?.type === "transfer" ? "prevod" : "výdavok";
  const what = snap?.title ? `${label} ${snap.title}` : label;
  const amount = snap?.amount ? ` · ${fmt(snap.amount)} €` : "";
  switch (e.action) {
    case "created": return `${subject} pridal(a) ${what}${amount}`;
    case "updated": return `${subject} upravil(a) ${what}${amount}`;
    case "deleted": return `${subject} zmazal(a) ${what}${amount}`;
    case "member_added": return `Pribudol člen ${e.after?.name ?? ""}`;
    case "member_removed": return `Odstránený člen ${e.before?.name ?? ""}`;
  }
}

export function HistoryRow({ event, group, extra }: { event: HistoryEvent; group: Group; extra?: string }) {
  const lines = diffs(event);
  return (
    <div className="hist">
      <div>{eventText(event, group)}</div>
      {lines.map((l) => <div key={l} className="diff">{l}</div>)}
      <div className="mu small">{fmtDateTime(event.at)}{extra ? ` · ${extra}` : ""}</div>
    </div>
  );
}
