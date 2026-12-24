import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** „Server“ s jednou skupinou; zapisuje si, čo mu appka pri úprave skupiny poslala. */
const server = { group: null as null | Record<string, unknown>, sent: [] as Record<string, unknown>[] };

vi.mock("./supabase", () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
    rpc: (fn: string, args: Record<string, unknown>) => ({
      abortSignal: async () => {
        if (fn === "update_group") {
          server.sent.push(args);
          server.group = { ...server.group, name: args.p_name, photo: args.p_photo };
        }
        const data = fn === "get_group" && server.group ? { group: server.group, members: [], transactions: [], events: [] } : null;
        return { data, error: null, status: 200 };
      },
    }),
  },
}));

/** Zariadenie s lokálnou kópiou skupiny, ktorá sa môže líšiť od servera. */
async function device(local: Record<string, unknown>) {
  const group = { id: "g1", token: "t", name: "Tatry", currency: "EUR", members: [], createdAt: "2026-01-01", ...local };
  const disk = new Map([["kwit:v2", JSON.stringify({ data: { groups: [group], transactions: [], events: [] }, outbox: [], failed: [] })]]);
  vi.stubGlobal("localStorage", { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v), removeItem: (k: string) => void disk.delete(k) });
  vi.resetModules();
  return await import("./store");
}

beforeEach(() => {
  server.sent = [];
  server.group = { id: "g1", name: "Tatry", currency: "EUR", photo: "data:nova", archived: false, isOwner: false, createdAt: "2026-01-01" };
});
afterEach(() => vi.unstubAllGlobals());

describe("updateGroup", () => {
  it("premenovanie neprepíše novšiu fotku zo servera starou lokálnou", async () => {
    const store = await device({ photo: "data:stara" });
    await store.updateGroup("g1", { name: "Vysoké Tatry" });
    expect(server.sent).toEqual([expect.objectContaining({ p_name: "Vysoké Tatry", p_photo: "data:nova" })]);
  });
  it("premenovanie nezmaže fotku, keď v zariadení chýba (plné úložisko)", async () => {
    const store = await device({});
    await store.updateGroup("g1", { name: "Vysoké Tatry" });
    expect(server.sent[0].p_photo).toBe("data:nova");
  });
  it("zmena fotky neprepíše novší názov a odstránenie fotky ju naozaj zmaže", async () => {
    server.group!.name = "Nový názov";
    const store = await device({ photo: "data:stara" });
    await store.updateGroup("g1", { photo: "data:moja" });
    await store.updateGroup("g1", { photo: undefined });
    expect(server.sent.map((a) => [a.p_name, a.p_photo])).toEqual([["Nový názov", "data:moja"], ["Nový názov", null]]);
  });
  it("pri neplatnom odkaze nič neposiela a vyhodí chybu", async () => {
    server.group = null;
    const store = await device({ photo: "data:stara" });
    await expect(store.updateGroup("g1", { name: "X" })).rejects.toThrow(/Odkaz skupiny/);
    expect(server.sent).toEqual([]);
  });
});
