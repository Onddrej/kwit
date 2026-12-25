import { describe, expect, it } from "vitest";
import { TRIP_EXPENSES, tripTotals, type TripCat } from "./landingTrip";

const sums = (step: number, cat: TripCat) => Object.fromEntries(tripTotals("sk", step, cat).map((c) => [c.id, c.total]));
const sum = (step: number, cat: TripCat) => tripTotals("sk", step, cat).reduce((a, c) => a + c.total, 0);

describe("tripTotals", () => {
  it("adds the new expense to the chosen category only", () => {
    expect(sums(0, "food")).toEqual({ lodging: 24000, food: 7260, transport: 3360, attractions: 7000, drinks: 950 });
    expect(sums(0, "drinks")).toEqual({ lodging: 24000, food: 2400, transport: 3360, attractions: 7000, drinks: 5810 });
  });
  it("keeps the earlier expenses in their own categories", () => {
    expect(sums(2, "lodging")).toEqual({ lodging: 27600, food: 7260, transport: 7860, attractions: 7000, drinks: 950 });
  });
  it("has the same total whichever category is chosen", () => {
    expect(TRIP_EXPENSES.map((e, i) => sum(i, e.cat))).toEqual([42570, 47070, 50670, 52050]);
    expect(sum(3, "lodging")).toBe(52050);
  });
  it("names categories in the language of the page", () => {
    expect(tripTotals("sk", 0, "food").map((c) => c.label)).toEqual(["Ubytovanie", "Jedlo", "Doprava", "Atrakcie", "Pitie"]);
    expect(tripTotals("en", 0, "food").map((c) => c.label)).toEqual(["Stay", "Food", "Transport", "Activities", "Drinks"]);
  });
});
