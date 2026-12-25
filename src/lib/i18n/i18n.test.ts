import { readdirSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { categoryChanges, categoryLabelProblem, DEFAULT_CATEGORIES, groupCategories, storedCategory } from "../categories";
import { demoData } from "../demoData";
import { transactionsCsv } from "../export";
import { dayLabel, fieldDate, fmtDateTime, fmtWhen, money } from "../format";
import { searchIcons } from "../iconSearch";
import { failureReason } from "../sync";
import type { Group, Transaction } from "../types";
import { DICTS, plural, pluralEn, S, setLang } from "./index";
import { LANG_SCRIPT } from "./script";
import { itemLabel, STORED, txTitle } from "./stored";

afterEach(() => setLang("sk"));

/** Všetky kľúče slovníka s druhom hodnoty; pri zoznamoch aj ich dĺžka. */
function shape(v: unknown, path = ""): string[] {
  if (typeof v === "function") return [`${path}()`];
  if (typeof v !== "object" || v === null) return [`${path}: ${typeof v}`];
  return Object.entries(v).flatMap(([k, x]) => shape(x, path ? `${path}.${k}` : k));
}
const SLOVAK = /[áäčďéíĺľňóôŕšťúýž]/i;

describe("slovníky", () => {
  it("majú v oboch jazykoch rovnaké kľúče", () => {
    expect(shape(DICTS.en).sort()).toEqual(shape(DICTS.sk).sort());
  });
  it("nemajú prázdne texty a v angličtine neostala slovenčina", () => {
    const texts = (v: unknown): string[] => {
      if (typeof v === "string") return [v];
      if (typeof v === "function") {
        const f = v as (...a: unknown[]) => string;
        return [String(f(1, 1, 1, 1)), String(f(5, 5, 5, 5))];
      }
      return Object.values(v as object).flatMap(texts);
    };
    for (const t of texts(DICTS.sk)) expect(t.trim()).not.toBe("");
    for (const t of texts(DICTS.en)) {
      expect(t.trim()).not.toBe("");
      expect(t).not.toMatch(SLOVAK);
    }
  });
  it("texty obrazoviek a komponentov sú len v slovníku", () => {
    // náhľad odkazu v správach a manifest ostávajú po slovensky, úvodná stránka má vlastné texty
    const skip = /landing|opengraph|manifest|LanguageSwitch|app[\\/]layout|token\][\\/]layout/;
    const found: string[] = [];
    for (const dir of ["src/app", "src/components"]) {
      for (const f of readdirSync(dir, { recursive: true, encoding: "utf8" })) {
        if (!f.endsWith(".tsx") || skip.test(`${dir}/${f}`)) continue;
        const code = readFileSync(`${dir}/${f}`, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*/g, "$1");
        for (const line of code.split("\n")) if (SLOVAK.test(line)) found.push(`${f}: ${line.trim()}`);
      }
    }
    expect(found).toEqual([]);
  });
  it("štýly do stránky nevkladajú slová", () => {
    const css = ["src/app", "src/components"].flatMap((dir) => readdirSync(dir).filter((f) => f.endsWith(".css")).map((f) => readFileSync(`${dir}/${f}`, "utf8"))).join("\n");
    expect(css.match(/content: "[^"]*\p{L}[^"]*"/gu)).toBeNull();
  });
});

describe("počty", () => {
  it("slovenčina má tri tvary", () => {
    expect([1, 2, 4, 5, 0, 21].map((n) => plural(n, "deň", "dni", "dní"))).toEqual(["1 deň", "2 dni", "4 dni", "5 dní", "0 dní", "21 dní"]);
  });
  it("angličtina má dva tvary aj nepravidelné", () => {
    expect([1, 0, 2].map((n) => pluralEn(n, "member"))).toEqual(["1 member", "0 members", "2 members"]);
    expect([1, 3].map((n) => pluralEn(n, "category", "categories"))).toEqual(["1 category", "3 categories"]);
  });
  it("texty s počtom sedia v oboch jazykoch", () => {
    expect([S.members(1), S.members(3), S.members(5)]).toEqual(["1 člen", "3 členovia", "5 členov"]);
    setLang("en");
    expect([S.members(1), S.members(3), S.members(5)]).toEqual(["1 member", "3 members", "5 members"]);
  });
});

describe("dátumy a sumy v angličtine", () => {
  // miestne konštruktory, aby testy dávali rovnaký výsledok v každom časovom pásme
  const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min);
  const NOW = at(2026, 11, 6, 14, 30);

  it("dátum má deň vpredu a skratku mesiaca", () => {
    setLang("en");
    expect(fieldDate("2026-12-24", "2026-12-24")).toBe("Today, 24. Dec");
    expect(fieldDate("2026-09-12", "2026-12-24")).toBe("12. Sep");
    expect(fieldDate("2025-09-12", "2026-12-24")).toBe("12. Sep 2025");
    expect(fmtDateTime(at(2026, 9, 12, 14, 32).toISOString())).toBe("12. Sep 14:32");
  });
  it("dnešok, včerajšok a čas pred chvíľou", () => {
    setLang("en");
    expect(dayLabel("2026-11-06", NOW)).toBe("Today");
    expect(dayLabel("2026-11-05", NOW)).toBe("Yesterday");
    expect(fmtWhen(at(2026, 11, 6, 14, 18).toISOString(), NOW)).toBe("12 min ago");
    expect(fmtWhen(at(2026, 11, 5, 21, 34).toISOString(), NOW)).toBe("21:34");
  });
  it("suma vyzerá rovnako ako v slovenčine", () => {
    const all = () => [money(4850, "EUR"), money(123456, "CZK"), S.percent(25)];
    const slovak = all();
    setLang("en");
    expect(all()).toEqual(slovak);
    expect(all()).toEqual(["48,50 €", slovak[1], "25 %"]);
  });
});

describe("uložené dáta sa prekladajú len pri zobrazení", () => {
  it("predvolená kategória je v angličtine preložená, premenovaná ostane", () => {
    setLang("en");
    const mine = DEFAULT_CATEGORIES.map((c) => (c.id === "food" ? { ...c, label: "Reštaurácie" } : c));
    const shown = groupCategories({ categories: mine });
    expect(shown.find((c) => c.id === "transport")?.label).toBe("Transport");
    expect(shown.find((c) => c.id === "food")?.label).toBe("Reštaurácie");
  });
  it("uloženie v angličtine nezmení slovenské názvy ostatným", () => {
    setLang("en");
    const saved = groupCategories({ categories: [...DEFAULT_CATEGORIES] }).map(storedCategory);
    expect(saved).toEqual([...DEFAULT_CATEGORIES]);
    expect(categoryChanges(DEFAULT_CATEGORIES, saved)).toEqual([]);
  });
  it("duplicitný názov sa kontroluje v zobrazenom jazyku", () => {
    setLang("en");
    expect(categoryLabelProblem("transport", groupCategories())).not.toBe("");
  });
  it("výber hotovosti a spoločná položka", () => {
    setLang("en");
    expect(txTitle({ type: "withdrawal", title: STORED.withdrawal })).toBe("Cash withdrawal");
    expect(txTitle({ type: "expense", title: STORED.withdrawal })).toBe(STORED.withdrawal);
    expect(itemLabel(STORED.item)).toBe("Item");
    expect(itemLabel("Voda")).toBe("Voda");
  });
});

describe("texty mimo obrazoviek v angličtine", () => {
  const group: Group = { id: "g", name: "Tatras", currency: "EUR", members: [{ id: "a", name: "Jana" }], createdAt: "" };
  const tx: Transaction = {
    id: "t", groupId: "g", type: "expense", title: "Dinner, drinks", date: "2026-07-12", amount: 4850,
    payers: [{ memberId: "a", amount: 4850 }], splitMode: "equal", shares: [], createdAt: "", updatedAt: "", createdBy: "a",
  };
  it("CSV má anglickú hlavičku, čiarky a desatinnú bodku", () => {
    setLang("en");
    const [head, row] = transactionsCsv(group, [tx]).split("\r\n");
    expect(head).toMatch(/Date,Type,Category/);
    expect(row).toBe('2026-07-12,Expense,Other,"Dinner, drinks",,48.50,,,,Jana,Jana');
  });
  it("hľadanie ikon pozná anglické aj slovenské slová", () => {
    setLang("en");
    expect(searchIcons("beer")).toContain("beer");
    expect(searchIcons("pivo")).toContain("beer");
  });
  it("chyby servera sú po anglicky", () => {
    setLang("en");
    for (const m of ["Neplatný odkaz", "Len správca môže mazať", "Kategória má výdavky", "niečo neznáme"]) expect(failureReason(m)).not.toMatch(SLOVAK);
  });
  it("ukážka je celá v anglickom jazyku, okrem mien", () => {
    setLang("en");
    const d = demoData();
    const texts = [...d.groups.map((g) => g.name), ...d.transactions.flatMap((t) => [t.title, t.note ?? ""])];
    expect(texts.filter((t) => t !== STORED.withdrawal && SLOVAK.test(t))).toEqual([]);
  });
});

describe("jazyk pri otvorení stránky", () => {
  /** Spustí skript z <head> s falošným prehliadačom a vráti, čo nastavil. */
  function open(url: string, { browser = "en-US", store = {}, blocked = false }: { browser?: string; store?: Record<string, string>; blocked?: boolean } = {}) {
    const href = `https://kwit.test${url}`;
    const attrs: Record<string, string> = {};
    const root = { lang: "sk", setAttribute: (k: string, v: string) => void (attrs[k] = v) };
    let shown = url;
    const localStorage = {
      getItem: (k: string) => { if (blocked) throw new Error("blocked"); return store[k] ?? null; },
      setItem: (k: string, v: string) => { if (blocked) throw new Error("blocked"); store[k] = v; },
    };
    new Function("document", "location", "localStorage", "navigator", "history", LANG_SCRIPT)(
      { documentElement: root }, { href, pathname: new URL(href).pathname }, localStorage, { language: browser },
      { state: null, replaceState: (_s: unknown, _t: string, u: string) => void (shown = u) },
    );
    return { lang: root.lang, waits: "data-wait" in attrs, saved: store["kwit:lang"], url: shown };
  }

  it("nové zariadenie sa riadi jazykom prehliadača a voľbu si uloží", () => {
    expect(open("/", { browser: "sk-SK" })).toMatchObject({ lang: "sk", waits: false, saved: "sk" });
    expect(open("/", { browser: "cs" })).toMatchObject({ lang: "sk" });
    expect(open("/", { browser: "de-DE" })).toMatchObject({ lang: "en", waits: true, saved: "en" });
  });
  it("kto už Kwit používa, ostane pri slovenčine", () => {
    expect(open("/", { store: { "kwit:v2": "{}" } })).toMatchObject({ lang: "sk", saved: "sk" });
  });
  it("uložená voľba má prednosť pred prehliadačom", () => {
    expect(open("/profile", { browser: "sk", store: { "kwit:lang": "en" } })).toMatchObject({ lang: "en", waits: true });
  });
  it("odkaz z úvodnej stránky má prednosť, uloží sa a z adresy zmizne", () => {
    expect(open("/demo?lang=en&x=1#a", { browser: "sk", store: { "kwit:lang": "sk" } })).toEqual({ lang: "en", waits: true, saved: "en", url: "/demo?x=1#a" });
    expect(open("/?lang=sk")).toEqual({ lang: "sk", waits: false, saved: "sk", url: "/" });
    expect(open("/?lang=xx", { browser: "sk" })).toMatchObject({ lang: "sk", url: "/" });
  });
  it("úvodná stránka má jazyk podľa adresy a voľbu nemení", () => {
    expect(open("/en", { browser: "sk" })).toEqual({ lang: "en", waits: false, saved: undefined, url: "/en" });
    expect(open("/o-kwite")).toEqual({ lang: "sk", waits: false, saved: undefined, url: "/o-kwite" });
  });
  it("funguje aj bez úložiska", () => {
    expect(open("/", { blocked: true })).toMatchObject({ lang: "en", waits: true });
  });
});
