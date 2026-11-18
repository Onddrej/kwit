"use client";

import { useState } from "react";
import { CategoryIcon, categoryTileStyle } from "./CategoryIcon";
import { Icon } from "./icons";
import "./categories.css";
import { addCategory, CATEGORY_PALETTE, categoryLabelProblem, findCategory, groupCategories, isBuiltin, newCategoryId, OTHER } from "@/lib/categories";
import { plural } from "@/lib/format";
import { ICON_GROUPS, searchIcons, suggestIcons } from "@/lib/iconSearch";
import { cleanText, LIMITS } from "@/lib/limits";
import { saveCategories } from "@/lib/store";
import type { Category, Group } from "@/lib/types";

/**
 * Okno „Nová kategória“ / „Upraviť kategóriu“ (len správca): názov, farba, ikona s vyhľadávaním a pri existujúcej
 * kategórii skrytie alebo zmazanie. `usage` je počet výdavkov s touto kategóriou. Ukladá sa hneď na server.
 */
export function CategoryEditor({ group, category, usage = 0, onClose, onSaved }: { group: Group; category?: Category; usage?: number; onClose: () => void; onSaved?: (id: string) => void }) {
  const cats = groupCategories(group);
  const isNew = !category;
  const firstFree = CATEGORY_PALETTE.find((p) => !cats.some((c) => c.color === p.color))?.color ?? CATEGORY_PALETTE[14].color;
  const [label, setLabel] = useState(category?.label ?? "");
  const [color, setColor] = useState(category?.color ?? firstFree);
  const [icon, setIcon] = useState(category?.icon ?? "star");
  // kým si správca ikonu nevyberie sám, nová kategória dostane prvú navrhnutú podľa názvu
  const [iconPicked, setIconPicked] = useState(!isNew);
  const [query, setQuery] = useState("");
  const [touched, setTouched] = useState(!isNew);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const labelProblem = categoryLabelProblem(label, cats, category?.id);
  const other = findCategory(cats, OTHER);
  const builtin = category ? isBuiltin(category.id) : false;
  const locked = category?.id === OTHER;
  const preview: Category = { id: category?.id ?? "new", label: cleanText(label) || "Názov", icon, color };

  const run = async (next: Category[], moved: string[] = [], savedId?: string) => {
    setBusy(true);
    setProblem("");
    try {
      await saveCategories(group.id, next, moved);
      if (savedId) onSaved?.(savedId);
      onClose();
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Kategórie sa nepodarilo uložiť.");
      setBusy(false);
    }
  };

  const save = () => {
    setTouched(true);
    if (labelProblem) return;
    const clean = { label: cleanText(label), icon, color };
    if (category) {
      if (clean.label === category.label && icon === category.icon && color === category.color) return onClose();
      void run(cats.map((c) => (c.id === category.id ? { ...c, ...clean } : c)));
    } else {
      const id = newCategoryId();
      void run(addCategory(cats, { id, ...clean }), [], id);
    }
  };

  const changeLabel = (v: string) => {
    setLabel(v);
    setTouched(true);
    if (!iconPicked) setIcon(suggestIcons(v, 1)[0] ?? "star");
  };

  const info = isNew
    ? "Nová kategória sa ukáže pri výdavku pred „Iné“. Poradie zmeníš v zozname kategórií."
    : locked
      ? "„Iné“ je kategória pre výdavky bez kategórie, preto sa nedá skryť ani zmazať."
      : builtin
        ? "Predvolená kategória. Dá sa skryť, ale nie zmazať; „Obnoviť predvolené“ ju vráti do pôvodnej podoby."
        : usage
          ? `Kategóriu má ${plural(usage, "výdavok", "výdavky", "výdavkov")}. Skrytím si ju výdavky nechajú, zmazaním sa presunú do „${other.label}“.`
          : "Kategória zatiaľ nemá výdavky, takže sa dá zmazať.";

  const q = query.trim();
  const results = q ? searchIcons(q) : [];
  const suggested = !q && cleanText(label) ? suggestIcons(label) : [];
  const iconButton = (name: string) => (
    <button
      key={name}
      type="button"
      className="ce-ic"
      aria-pressed={name === icon}
      aria-label={`Ikona ${name}`}
      title={name}
      style={name === icon ? { background: color, color: "#fff" } : undefined}
      onClick={() => {
        setIcon(name);
        setIconPicked(true);
      }}
    >
      <CategoryIcon name={name} size={20} />
    </button>
  );

  return (
    <div className="sheet-back" role="dialog" aria-modal="true" aria-label={isNew ? "Nová kategória" : "Upraviť kategóriu"} onClick={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <form className="sheet ce" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="ce-head">
          <h2 className="big" style={{ fontSize: 20 }}>{isNew ? "Nová kategória" : "Upraviť kategóriu"}</h2>
          <button type="button" className="icon-btn" aria-label="Zavrieť" onClick={onClose}><Icon name="close" /></button>
        </div>

        <div className="ce-preview" aria-hidden="true">
          <span className="ce-tile" style={categoryTileStyle({ color })}><CategoryIcon name={icon} size={30} /></span>
          <span className="catchip" aria-pressed="true" style={{ background: color, borderColor: color }}><CategoryIcon name={icon} size={16} />{preview.label}</span>
        </div>

        <div className="field me-box">
          <label htmlFor="ce-name">Názov</label>
          <input id="ce-name" value={label} maxLength={LIMITS.category} placeholder="napr. Trajekt" autoComplete="off" autoFocus={isNew} enterKeyHint="done"
            onChange={(e) => changeLabel(e.target.value)} aria-invalid={touched && !!labelProblem} />
        </div>
        {touched && labelProblem && <p className="ce-err" role="alert">{labelProblem}</p>}

        <div className="f-lab ce-lab">Farba</div>
        <div className="ce-colors" role="radiogroup" aria-label="Farba">
          {CATEGORY_PALETTE.map((p) => {
            const owner = cats.find((c) => c.id !== category?.id && c.color === p.color);
            return (
              <button key={p.color} type="button" role="radio" aria-checked={p.color === color} className={`ce-sw${owner ? " used" : ""}`}
                style={{ background: p.color, color: p.color }} aria-label={owner ? `${p.name}, už má ${owner.label}` : p.name} title={owner ? `${p.name} · už má ${owner.label}` : p.name}
                onClick={() => setColor(p.color)}>
                {p.color === color && <span style={{ color: "#fff", display: "flex" }}><Icon name="check" size={16} stroke={3} /></span>}
              </button>
            );
          })}
        </div>
        {cats.some((c) => c.id !== category?.id && c.color === color) && <p className="mu small ce-hint">Bodka znamená, že farbu už má iná kategória. Použiť ju môžeš, len v grafe splynú.</p>}

        <div className="f-lab ce-lab">Ikona</div>
        <div className="ce-search">
          <Icon name="search" size={18} />
          <input id="ce-icon-q" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Hľadať ikonu, napr. pivo, benzín" autoComplete="off" aria-label="Hľadať ikonu" />
          {q && <button type="button" aria-label="Vymazať hľadanie" onClick={() => setQuery("")}><Icon name="close" size={16} /></button>}
        </div>
        {q ? (
          results.length ? (
            <>
              <div className="ce-igroup"><span>Výsledky</span><span>{plural(results.length, "ikona", "ikony", "ikon")}</span></div>
              <div className="ce-icons">{results.map(iconButton)}</div>
            </>
          ) : (
            <p className="ce-empty">Pre „{q}“ sa nič nenašlo. Skús iné slovo, napr. „jedlo“, „auto“ alebo „šport“.</p>
          )
        ) : (
          <>
            {suggested.length > 0 && (
              <>
                <div className="ce-igroup"><span>Podľa názvu „{cleanText(label)}“</span></div>
                <div className="ce-icons">{suggested.map(iconButton)}</div>
              </>
            )}
            {ICON_GROUPS.map((g) => (
              <div key={g.label}>
                <div className="ce-igroup"><span>{g.label}</span></div>
                <div className="ce-icons">{g.icons.map(([name]) => iconButton(name))}</div>
              </div>
            ))}
          </>
        )}

        <div className="ce-note">{info}</div>

        {confirmDelete && category && (
          <div className="ce-confirm" role="alert">
            <b>Zmazať kategóriu „{category.label}“?</b>
            <div className="mu small">
              {usage
                ? `${plural(usage, "výdavok sa presunie", "výdavky sa presunú", "výdavkov sa presunie")} do „${other.label}“. Späť sa to vrátiť nedá. Do aktivity sa zapíše jeden záznam.`
                : "Nemá žiadne výdavky. Zmena sa zapíše do aktivity skupiny."}
            </div>
            <div className="ce-acts">
              <button type="button" className="btn soft" onClick={() => setConfirmDelete(false)} disabled={busy}>Nechať</button>
              <button type="button" className="btn red" disabled={busy} onClick={() => void run(cats.filter((c) => c.id !== category.id), usage ? [category.id] : [])}>
                {busy ? "Mažem…" : usage ? "Presunúť a zmazať" : "Zmazať"}
              </button>
            </div>
          </div>
        )}

        {problem && <div className="banner warn" style={{ marginTop: 10 }} role="alert"><Icon name="alert" size={16} /> {problem}</div>}

        <div className="ce-acts">
          {category && !locked && (
            <button type="button" className="btn soft" disabled={busy} onClick={() => void run(cats.map((c) => (c.id === category.id ? { ...c, hidden: !category.hidden } : c)))}>
              <Icon name={category.hidden ? "eye" : "eyeoff"} size={17} /> {category.hidden ? "Zobraziť" : "Skryť"}
            </button>
          )}
          {category && !builtin && !confirmDelete && (
            <button type="button" className="btn red" disabled={busy} onClick={() => setConfirmDelete(true)}>
              <Icon name="trash" size={17} /> Zmazať
            </button>
          )}
          <button type="submit" className="btn" disabled={busy || (touched && !!labelProblem)}>{busy && !confirmDelete ? "Ukladám…" : isNew ? "Pridať" : "Uložiť"}</button>
        </div>
      </form>
    </div>
  );
}
