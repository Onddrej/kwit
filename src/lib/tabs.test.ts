import { describe, expect, it } from "vitest";
import { tabFor } from "./tabs";

describe("tabFor", () => {
  it("marks the four main tabs", () => {
    expect(tabFor("/")).toEqual({ active: "groups" });
    expect(tabFor("/activity")).toEqual({ active: "activity" });
    expect(tabFor("/trips")).toEqual({ active: "trips" });
    expect(tabFor("/profile")).toEqual({ active: "profile" });
  });

  it("passes the group on group and trip detail", () => {
    expect(tabFor("/groups/abc")).toEqual({ active: "groups", groupId: "abc" });
    expect(tabFor("/trips/abc")).toEqual({ active: "trips", groupId: "abc" });
  });

  it("hides the bar on forms and nested screens", () => {
    for (const p of ["/groups/new", "/groups/abc/settings", "/groups/abc/tx/new", "/groups/abc/tx/t1", "/join/tok", "/demo", "/nope"]) {
      expect(tabFor(p)).toBeNull();
    }
  });
});
