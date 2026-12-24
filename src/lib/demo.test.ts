import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Každý dopyt na server sa zapíše: ukážka nesmie poslať žiadny. */
const calls: string[] = [];
vi.mock("./supabase", () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: { user: { id: "u1" } } } }) },
    rpc: (fn: string) => {
      calls.push(fn);
      return { abortSignal: async () => ({ data: fn === "list_my_groups" ? [{ id: "g9", token: "t9" }] : null, error: null, status: 200 }) };
    },
  },
}));

type Saved = { data: { groups: { id: string; name: string; meId?: string; members: { id: string }[] }[]; transactions: { groupId: string; title: string }[]; events: { groupId: string }[] } };

const storage = (disk: Map<string, string>) => ({
  getItem: (k: string) => disk.get(k) ?? null,
  setItem: (k: string, v: string) => void disk.set(k, v),
  removeItem: (k: string) => void disk.delete(k),
  key: (i: number) => [...disk.keys()][i] ?? null,
  get length() {
    return disk.size;
  },
});

const group = (id: string, name: string, token?: string) => ({ id, token, name, currency: "EUR", members: [{ id: `${id}-m`, name: "Ja" }], createdAt: "2026-01-01" });
const tx = (groupId: string) => ({ id: `${groupId}-t`, groupId, type: "expense", title: "Obed", date: "2026-01-02", amount: 1000, payers: [], splitMode: "equal", shares: [], createdAt: "2026-01-02", updatedAt: "2026-01-02" });

/** Zariadenie so skutočnou skupinou. `open` je nové načítanie stránky v karte (čistá kópia modulov, rovnaké úložisko). */
function device(groups = [group("g1", "Tatry", "t1")]) {
  const local = new Map([["kwit:v2", JSON.stringify({ data: { groups, transactions: groups.map((g) => tx(g.id)), events: groups.map((g) => ({ id: `${g.id}-e`, groupId: g.id })) }, outbox: [], failed: [] })]]);
  const tab = () => {
    const session = new Map([["kwit:splash", "1"]]);
    const open = async (pathname = "/") => {
      const replaced: string[] = [];
      vi.stubGlobal("localStorage", storage(local));
      vi.stubGlobal("sessionStorage", storage(session));
      const location = { pathname, replace: (to: string) => void replaced.push(to) };
      vi.stubGlobal("location", location);
      vi.stubGlobal("window", { location, addEventListener() {}, removeEventListener() {} });
      vi.resetModules();
      const demo = await import("./demo");
      const store = await import("./store");
      const order = await import("./groupOrderStore");
      const recent = await import("./recentGroups");
      const iban = await import("./savedIban");
      return { demo, store, order, recent, iban, replaced };
    };
    return { session, open };
  };
  const real = () => JSON.parse(local.get("kwit:v2")!) as Saved;
  return { local, tab, real };
}
const demoData = (session: Map<string, string>) => (JSON.parse(session.get("kwit:demo:kwit:v2")!) as Saved).data;

beforeEach(() => {
  calls.length = 0;
});
afterEach(() => vi.unstubAllGlobals());

describe("demo mode", () => {
  it("shows only the sample groups and leaves the real ones untouched", async () => {
    const d = device();
    const before = d.local.get("kwit:v2");
    const t = d.tab();
    const page = await t.open("/demo");
    expect(page.demo.isDemo()).toBe(false);
    expect(page.store.startDemo()).toBe(true);
    expect(page.replaced).toEqual(["/"]);

    const { demo, store } = await t.open("/");
    expect(demo.isDemo()).toBe(true);
    const groups = demoData(t.session).groups;
    expect(groups.map((g) => g.name)).toEqual(["Maroko 2026 (ukážka)", "Byt Brno (ukážka)", "Chata Tatry (ukážka)"]);
    store.setMe(groups[0].id, groups[0].members[1].id);
    expect(demoData(t.session).groups[0].meId).toBe(groups[0].members[1].id);
    expect(d.local.get("kwit:v2")).toBe(before);
  });

  it("keeps changes after a reload and other tabs stay real", async () => {
    const d = device();
    const t = d.tab();
    (await t.open("/demo")).store.startDemo();
    const first = await t.open("/");
    const g = demoData(t.session).groups[0];
    first.store.saveTransaction({ groupId: g.id, type: "expense", title: "Zmrzlina", date: "2026-09-13", amount: 500, payers: [{ memberId: g.members[0].id, amount: 500 }], splitMode: "equal", shares: [] });
    const again = await t.open(`/groups/${g.id}`);
    again.store.setMe(g.id, g.members[0].id);
    expect(demoData(t.session).transactions.some((x) => x.title === "Zmrzlina")).toBe(true);
    expect((await d.tab().open("/")).demo.isDemo()).toBe(false);
  });

  it("returns to the real groups on exit and cleans up after itself", async () => {
    const d = device();
    const t = d.tab();
    (await t.open("/demo")).store.startDemo();
    const inside = await t.open("/");
    inside.demo.exitDemo();
    expect(inside.replaced).toEqual(["/"]);
    expect([...t.session.keys()]).toEqual(["kwit:splash"]);
    const { demo, store } = await t.open("/");
    expect(demo.isDemo()).toBe(false);
    store.setMe("g1", "g1-m");
    expect(d.real().data.groups.map((g) => [g.id, g.meId])).toEqual([["g1", "g1-m"]]);
  });

  it("never talks to the server and keeps device settings separate", async () => {
    const d = device();
    d.local.set("kwit:iban", "SK00");
    const t = d.tab();
    (await t.open("/demo")).store.startDemo();
    const { store, order, recent, iban } = await t.open("/");
    store.startSync();
    await store.syncOwned("u1");
    await store.refreshAll(true);
    order.saveGroupOrder(["demo-1"]);
    await order.syncGroupOrder(true);
    recent.rememberGroup("demo-1");
    expect(iban.getSavedIban()).toBeNull();
    iban.saveIban("CZ11");
    expect(calls).toEqual([]);
    expect([...d.local.keys()].sort()).toEqual(["kwit:iban", "kwit:v2"]);
    expect(d.local.get("kwit:iban")).toBe("SK00");
  });

  it("ends by itself on screens that work with real groups", async () => {
    const d = device();
    for (const path of ["/join", "/join/tok", "/groups/new"]) {
      const t = d.tab();
      (await t.open("/demo")).store.startDemo();
      expect((await t.open(path)).demo.isDemo()).toBe(false);
      expect((await t.open("/")).demo.isDemo()).toBe(false);
    }
  });

  it("reports when the browser has no storage", async () => {
    const d = device();
    const t = d.tab();
    const { store, replaced } = await t.open("/demo");
    vi.stubGlobal("sessionStorage", { getItem: () => null, setItem: () => { throw new Error("blocked"); }, removeItem() {}, key: () => null, length: 0 });
    expect(store.startDemo()).toBe(false);
    expect(replaced).toEqual([]);
  });
});

describe("sample groups mixed in by older versions", () => {
  it("removes them but keeps real groups and a renamed local one", async () => {
    const d = device([group("g1", "Tatry", "t1"), group("d1", "Maroko 2026 (ukážka)"), group("d2", "Náš byt"), group("g2", "Test (ukážka)", "t2")]);
    const { store } = await d.tab().open("/");
    store.setMe("g1", "g1-m");
    const { groups, transactions, events } = d.real().data;
    for (const ids of [groups.map((g) => g.id), transactions.map((x) => x.groupId), events.map((e) => e.groupId)]) expect(ids).toEqual(["g1", "d2", "g2"]);
  });
});
