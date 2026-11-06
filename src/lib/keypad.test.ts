import { describe, expect, it } from "vitest";
import { applyKey, EXPR_MAX_LEN, NUMBER_MAX_INT_DIGITS } from "../components/Keypad";

const type = (keys: string) => [...keys].reduce((e, k) => applyKey(e, k), "");

describe("číselník a dĺžka výrazu", () => {
  it("obmedzí počet číslic jedného čísla", () => {
    expect(type("1".repeat(20))).toHaveLength(NUMBER_MAX_INT_DIGITS);
  });
  it("desatinná časť má najviac dve miesta aj pri dlhom čísle", () => {
    expect(type("123456789,456")).toBe("123456789,45");
  });
  it("obmedzí celkovú dĺžku výrazu", () => {
    const long = type("99+".repeat(40));
    expect(long.length).toBeLessThanOrEqual(EXPR_MAX_LEN);
  });
  it("zmazanie funguje aj na plnom výraze", () => {
    const full = type("99+".repeat(40));
    expect(applyKey(full, "⌫")).toHaveLength(full.length - 1);
  });
});
