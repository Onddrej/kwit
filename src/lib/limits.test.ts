import { describe, expect, it } from "vitest";
import { cleanText, LIMITS, memberNameProblem, sameName } from "./limits";

describe("limity a validácia mien", () => {
  it("zbalí medzery", () => {
    expect(cleanText("  Anna   Mária \n")).toBe("Anna Mária");
  });
  it("porovnáva mená bez ohľadu na veľkosť písmen, diakritiku a medzery", () => {
    expect(sameName(" peter ", "Peter")).toBe(true);
    expect(sameName("Tomáš", "tomas")).toBe(true);
    expect(sameName("Jana", "Janka")).toBe(false);
  });
  it("vráti dôvod, prečo meno nie je platné", () => {
    expect(memberNameProblem("   ", [])).toMatch(/meno/i);
    expect(memberNameProblem("x".repeat(LIMITS.member + 1), [])).toMatch(/najviac/);
    expect(memberNameProblem("peter", ["Peter"])).toMatch(/už je/);
    expect(memberNameProblem("Anna", ["Peter"])).toBe("");
  });
});
