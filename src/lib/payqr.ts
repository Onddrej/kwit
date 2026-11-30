import { CurrencyCode, encode, PaymentOptions } from "bysquare/pay";
import { renderSVG } from "uqr";
import type { Cents } from "./types";

/**
 * Platba vo formáte PAY by square (QR, ktorý načítajú slovenské bankové appky): IBAN, suma, mena, správa a príjemca.
 * Knižnica odstráni diakritiku (niektoré banky ju inak nezobrazia správne).
 */
export function payBySquare(p: { iban: string; amount: Cents; currency: string; message: string; name: string }): string {
  return encode({
    payments: [
      {
        type: PaymentOptions.PaymentOrder,
        amount: p.amount / 100,
        currencyCode: p.currency as keyof typeof CurrencyCode,
        paymentNote: p.message.slice(0, 140),
        beneficiary: { name: p.name.slice(0, 70) },
        bankAccounts: [{ iban: p.iban }],
      },
    ],
  });
}

/** QR kód ako SVG; veľkosť určí CSS (SVG má len viewBox). */
export function qrSvg(text: string): string {
  return renderSVG(text, { pixelSize: 4, border: 2 }).replace(/\s(width|height)="[^"]*"/g, "");
}
