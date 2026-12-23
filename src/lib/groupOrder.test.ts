import { describe, expect, it } from "vitest";
import { moveGroup, sortGroups } from "./groupOrder";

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
});
