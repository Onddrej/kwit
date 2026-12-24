import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchRate, rateNote } from "./rates";

const disk = new Map<string, string>();
beforeEach(() => {
  disk.clear();
  vi.useFakeTimers();
  vi.stubGlobal("localStorage", { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v) });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("fetchRate", () => {
  it("načíta kurz a zapamätá si ho na použitie bez internetu", async () => {
    vi.stubGlobal("fetch", async () => ({ json: async () => ({ rates: { EUR: 0.04 } }) }));
    expect(await fetchRate("CZK", "EUR")).toEqual({ rate: 0.04, cached: false });
    vi.stubGlobal("fetch", async () => { throw new Error("offline"); });
    expect(await fetchRate("CZK", "EUR")).toEqual({ rate: 0.04, cached: true });
    expect(await fetchRate("USD", "EUR")).toBeNull();
  });
  it("zaseknutý server neblokuje formulár: po limite použije uložený kurz", async () => {
    disk.set("kwit:rates", JSON.stringify({ "CZK>EUR": 0.05 }));
    vi.stubGlobal("fetch", (_url: string, o?: { signal?: AbortSignal }) => new Promise((_ok, fail) => o?.signal?.addEventListener("abort", () => fail(new Error("abort")))));
    const p = fetchRate("CZK", "EUR");
    await vi.advanceTimersByTimeAsync(8000);
    expect(await p).toEqual({ rate: 0.05, cached: true });
  });
});

describe("rateNote", () => {
  it("pri staršom výdavku upozorní, že kurz je dnešný", () => {
    expect(rateNote("live", "2026-12-24", "2026-12-24")).toMatch(/^Aktuálny kurz/);
    expect(rateNote("live", "2026-07-03", "2026-12-24")).toBe("Toto je dnešný kurz, výdavok má dátum 3. 7. Ak bol kurz vtedy iný, uprav ho.");
    expect(rateNote("", "2026-07-03", "2026-12-24")).toBe("");
  });
});
