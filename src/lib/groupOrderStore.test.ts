import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseOrder } from "./groupOrder";

/** Účet na „serveri“ a dve zariadenia, každé s vlastným úložiskom a vlastnou kópiou modulu. */
const server = { user: "u1" as string | null, online: true, orders: new Map<string, string[]>(), onGet: undefined as (() => void) | undefined };

vi.mock("./supabase", () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: server.user ? { user: { id: server.user } } : null } }) },
    rpc: (fn: string, args?: { p_ids: string[] }) => ({
      abortSignal: async () => {
        if (!server.online) return { data: null, error: { message: "offline" } };
        if (fn === "set_group_order") server.orders.set(server.user!, args!.p_ids);
        else server.onGet?.();
        return { data: fn === "get_group_order" ? (server.orders.get(server.user!) ?? null) : null, error: null };
      },
    }),
  },
}));

async function device(saved?: string) {
  const disk = new Map<string, string>(saved ? [["kwit:groupOrder", saved]] : []);
  const storage = { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v) };
  vi.resetModules();
  const mod = await import("./groupOrderStore");
  const on = async <T,>(fn: () => T | Promise<T>) => {
    vi.stubGlobal("localStorage", storage);
    return await fn();
  };
  return {
    save: (ids: string[]) => on(() => mod.saveGroupOrder(ids)),
    sync: () => on(() => mod.syncGroupOrder(true)),
    hold: (v: boolean) => mod.holdGroupOrder(v),
    ids: () => parseOrder(disk.get("kwit:groupOrder") ?? null).ids,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  Object.assign(server, { user: "u1", online: true, orders: new Map(), onGet: undefined });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("group order sync", () => {
  it("shows the order from the phone on the computer and back", async () => {
    const phone = await device();
    const pc = await device();
    await phone.save(["b", "a"]);
    await phone.sync();
    await pc.sync();
    expect(pc.ids()).toEqual(["b", "a"]);
    await pc.save(["a", "b"]);
    await pc.sync();
    await phone.sync();
    expect(phone.ids()).toEqual(["a", "b"]);
  });

  it("uploads an order saved before accounts were supported", async () => {
    const phone = await device('["b","a"]');
    await phone.sync();
    expect(server.orders.get("u1")).toEqual(["b", "a"]);
  });

  it("keeps an offline change and sends it later", async () => {
    server.orders.set("u1", ["a", "b"]);
    const phone = await device();
    await phone.sync();
    server.online = false;
    await phone.save(["b", "a"]);
    await phone.sync();
    server.online = true;
    await phone.sync();
    expect(phone.ids()).toEqual(["b", "a"]);
    expect(server.orders.get("u1")).toEqual(["b", "a"]);
  });

  it("does not overwrite another account or sync when signed out", async () => {
    server.orders.set("u2", ["x"]);
    const phone = await device();
    server.user = null;
    await phone.save(["b", "a"]);
    await phone.sync();
    expect(server.orders.size).toBe(1);
    server.user = "u2";
    await phone.sync();
    expect(phone.ids()).toEqual(["x"]);
  });

  it("does not replace the order while the user is moving groups", async () => {
    server.orders.set("u1", ["a", "b"]);
    const phone = await device('["b","a"]');
    phone.hold(true);
    await phone.sync();
    expect(phone.ids()).toEqual(["b", "a"]);
    phone.hold(false);
    server.onGet = () => phone.hold(true);
    await phone.sync();
    expect(phone.ids()).toEqual(["b", "a"]);
  });
});
