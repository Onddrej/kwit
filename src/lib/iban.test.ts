import { describe, expect, it } from "vitest";
import { checkIban, formatIban, normalizeIban, recentIbanChange, shortIban } from "./iban";

const OK = "SK3112000000198742637541";

describe("IBAN", () => {
  it("prijme IBAN s medzerami a malými písmenami a nájde banku", () => {
    expect(normalizeIban(" sk31 1200 0000 1987 4263 7541 ")).toBe(OK);
    expect(checkIban("sk31 1200 0000 1987 4263 7541")).toEqual({ ok: true, iban: OK });
    expect(checkIban("SK13 0900 0000 0051 1234 5678")).toMatchObject({ bank: "Slovenská sporiteľňa" });
  });
  it("odhalí preklep v číslici", () => {
    expect(checkIban("SK3112000000198742637542")).toEqual({ ok: false, reason: "checksum" });
  });
  it("rozlíši prázdny, neúplný a zlý tvar", () => {
    expect(checkIban("")).toEqual({ ok: false, reason: "empty" });
    expect(checkIban("SK31 12")).toEqual({ ok: false, reason: "short" });
    expect(checkIban("1234")).toEqual({ ok: false, reason: "format" });
    expect(checkIban(OK + "1")).toEqual({ ok: false, reason: "length" });
  });
  it("iné krajiny overí len kontrolným súčtom", () => {
    expect(checkIban("GB82 WEST 1234 5698 7654 32")).toEqual({ ok: true, iban: "GB82WEST12345698765432" });
  });
  it("formátuje po štyroch znakoch a skracuje", () => {
    expect(formatIban(OK)).toBe("SK31 1200 0000 1987 4263 7541");
    expect(shortIban(OK)).toBe("SK31 1200 … 7541");
  });
});

describe("upozornenie na zmenu IBAN", () => {
  const now = Date.parse("2026-11-30T12:00:00Z");
  const group = { members: [{ id: "o", name: "Ondrej" }, { id: "d", name: "Dano" }] };
  it("upozorní, keď IBAN za posledný týždeň zmenil niekto iný", () => {
    expect(recentIbanChange(group, { id: "o", name: "Ondrej", iban: OK, ibanChangedAt: "2026-11-28T10:00:00Z", ibanChangedBy: "d" }, now)).toEqual({ by: "Dano", at: "2026-11-28T10:00:00Z" });
  });
  it("neupozorní na vlastnú ani starú zmenu", () => {
    expect(recentIbanChange(group, { id: "o", name: "Ondrej", iban: OK, ibanChangedAt: "2026-11-28T10:00:00Z", ibanChangedBy: "o" }, now)).toBeNull();
    expect(recentIbanChange(group, { id: "o", name: "Ondrej", iban: OK, ibanChangedAt: "2026-11-20T10:00:00Z", ibanChangedBy: "d" }, now)).toBeNull();
  });
});
