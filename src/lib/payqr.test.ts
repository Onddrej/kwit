import { describe, expect, it } from "vitest";
import { decode } from "bysquare/pay";
import { payBySquare, qrSvg } from "./payqr";

describe("PAY by square", () => {
  it("zakóduje IBAN, sumu s centami, menu a správu", () => {
    const qr = payBySquare({ iban: "SK3112000000198742637541", amount: 12050, currency: "EUR", message: "Kwit · Maroko surftrip '26", name: "Ondrej Kalný" });
    const p = decode(qr).payments[0];
    expect(p.amount).toBe(120.5);
    expect(p.currencyCode).toBe("EUR");
    expect(p.bankAccounts[0].iban).toBe("SK3112000000198742637541");
    expect(p.paymentNote).toBe("Kwit · Maroko surftrip '26".normalize("NFD").replace(/[̀-ͯ]/g, ""));
  });
  it("vykreslí SVG bez pevných rozmerov", () => {
    const svg = qrSvg("test");
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain("viewBox");
    expect(svg).not.toMatch(/\swidth="/);
  });
});
