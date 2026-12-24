import { describe, expect, it } from "vitest";
import { afterPull, moveGroup, parseOrder, sortGroups } from "./groupOrder";

const g = (...ids: string[]) => ids.map((id) => ({ id }));
const ids = (list: { id: string }[]) => list.map((x) => x.id);

describe("sortGroups", () => {
  it("keeps the original order when nothing is saved", () => {
    expect(ids(sortGroups(g("a", "b", "c"), []))).toEqual(["a", "b", "c"]);
  });

  it("uses the saved order, puts new groups last and ignores removed ones", () => {
    expect(ids(sortGroups(g("new1", "a", "b", "new2"), ["b", "gone", "a"]))).toEqual(["b", "a", "new1", "new2"]);
  });
});

describe("moveGroup", () => {
  it("moves a group up and down", () => {
    expect(moveGroup(["a", "b", "c"], ["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    expect(moveGroup(["a", "b", "c"], ["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"]);
  });

  it("keeps archived groups in their place", () => {
    expect(moveGroup(["a", "arch", "b", "c"], ["a", "b", "c"], 2, 0)).toEqual(["c", "arch", "a", "b"]);
  });

  it("keeps groups known only to another device and appends new ones", () => {
    expect(moveGroup(["a", "elsewhere", "b"], ["a", "b", "new"], 2, 0)).toEqual(["new", "elsewhere", "a", "b"]);
  });
});

describe("parseOrder", () => {
  it("reads the current and the first format and survives garbage", () => {
    expect(parseOrder('{"ids":["a",1],"dirty":true,"user":"u"}')).toEqual({ ids: ["a"], dirty: true, user: "u" });
    expect(parseOrder('["a","b"]')).toEqual({ ids: ["a", "b"], dirty: false, user: null });
    for (const raw of [null, "{", "5", "{}"]) expect(parseOrder(raw)).toEqual({ ids: [], dirty: false, user: null });
  });
});

describe("afterPull", () => {
  const local = { ids: ["a", "b"], dirty: true, user: null };

  it("prefers the order saved in the account", () => {
    expect(afterPull(local, "u", ["b", "a"])).toEqual({ ids: ["b", "a"], dirty: false, user: "u" });
  });

  it("uploads the device order when the account has none", () => {
    expect(afterPull({ ...local, dirty: false }, "u", null)).toEqual({ ids: ["a", "b"], dirty: true, user: "u" });
    expect(afterPull({ ids: [], dirty: false, user: null }, "u", null)).toEqual({ ids: [], dirty: false, user: "u" });
  });
});
