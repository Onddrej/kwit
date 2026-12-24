import { describe, expect, it } from "vitest";
import { countUp } from "./countUp";
import { dirham, euro, isLanding } from "./landing";

describe("isLanding", () => {
  it("knows both language versions", () => {
    for (const p of ["/o-kwite", "/en", "/en/"]) expect(isLanding(p)).toBe(true);
  });
  it("leaves app screens alone", () => {
    for (const p of ["/", "/demo", "/groups/en", "/join/abc", "/english"]) expect(isLanding(p)).toBe(false);
  });
});

describe("amounts", () => {
  it("writes them the way each language does", () => {
    expect(euro(4210, "sk", "−")).toBe("−42,10\u00a0€");
    expect(euro(4210, "en", "−")).toBe("−€42.10");
    expect(dirham(1400, "sk")).toBe("1\u00a0400\u00a0MAD");
    expect(dirham(350, "en")).toBe("350\u00a0MAD");
    expect(dirham(1400, "en")).toBe("1,400\u00a0MAD");
  });
});

describe("countUp", () => {
  it("starts at the given number and ends at the exact original text", () => {
    const up = countUp("+374,65\u00a0€")!;
    expect(up(0)).toBe("+0,00\u00a0€");
    expect(up(1)).toBe("+374,65\u00a0€");
  });
  it("keeps the notation in between", () => {
    expect(countUp("€111.60")!(0.5)).toBe("€97.65");
    expect(countUp("1,400\u00a0MAD", 2000)!(0)).toBe("2,000\u00a0MAD");
    expect(countUp("1\u00a0400\u00a0MAD", 2000)!(0)).toBe("2\u00a0000\u00a0MAD");
    expect(countUp("46\u00a0%")!(0)).toBe("0\u00a0%");
  });
  it("gives up on text without a number", () => {
    expect(countUp("vyrovnané")).toBeNull();
  });
});
