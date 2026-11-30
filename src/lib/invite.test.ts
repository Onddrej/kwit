import { describe, expect, it } from "vitest";
import { formatCode, parseInvite } from "./invite";

const TOKEN = "a".repeat(32) + "0123456789abcdef".repeat(2);

describe("parseInvite", () => {
  it("vytiahne token z odkazu", () => {
    expect(parseInvite(`https://kwit.app/join/${TOKEN}`)).toEqual({ kind: "token", token: TOKEN });
    expect(parseInvite(`Pridaj sa: https://kwit.app/join/${TOKEN} 🙂`)).toEqual({ kind: "token", token: TOKEN });
    expect(parseInvite(`  ${TOKEN.toUpperCase()} `)).toEqual({ kind: "token", token: TOKEN });
  });

  it("prijme kód s pomlčkou, medzerou aj malými písmenami", () => {
    expect(parseInvite("K7F3-9QXM")).toEqual({ kind: "code", code: "K7F39QXM" });
    expect(parseInvite("k7f3 9qxm")).toEqual({ kind: "code", code: "K7F39QXM" });
  });

  it("odmietne nezmysly a zlú dĺžku", () => {
    expect(parseInvite("")).toBeNull();
    expect(parseInvite("K7F3-9QX")).toBeNull();
    expect(parseInvite("K7F3-9QXMM")).toBeNull();
    expect(parseInvite("O0I1L-ABC")).toBeNull();
    expect(parseInvite(`https://kwit.app/join/${TOKEN.slice(1)}`)).toBeNull();
  });
});

it("formatCode rozdelí kód na dve štvorice", () => {
  expect(formatCode("K7F39QXM")).toBe("K7F3-9QXM");
});
