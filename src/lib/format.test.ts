import { describe, expect, it } from "vitest";
import { dayLabel, fieldDate, fmtWhen, localDay } from "./format";

// miestne konštruktory, aby testy dávali rovnaký výsledok v každom časovom pásme
const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min);
const NOW = at(2026, 11, 6, 14, 30);

describe("fieldDate", () => {
  it("rok ukáže, len keď nie je tento, a dnešok označí", () => {
    expect(fieldDate("2026-12-24", "2026-12-24")).toBe("Dnes, 24. 12.");
    expect(fieldDate("2026-03-05", "2026-12-24")).toBe("5. 3.");
    expect(fieldDate("2025-12-31", "2026-01-01")).toBe("31. 12. 2025");
  });
});

describe("localDay", () => {
  it("formátuje miestny deň z Date aj z ISO času", () => {
    expect(localDay(at(2026, 3, 5, 23, 59))).toBe("2026-03-05");
    expect(localDay(at(2026, 3, 5, 0, 1).toISOString())).toBe("2026-03-05");
  });
});

describe("dayLabel", () => {
  it("rozlíši dnes, včera a staršie dni", () => {
    expect(dayLabel("2026-11-06", NOW)).toBe("Dnes");
    expect(dayLabel("2026-11-05", NOW)).toBe("Včera");
    expect(dayLabel("2026-11-03", NOW)).toBe("3. 11.");
  });
  it("pridá rok, ak je iný ako aktuálny", () => {
    expect(dayLabel("2025-12-31", NOW)).toBe("31. 12. 2025");
  });
  it("včera funguje aj cez hranicu mesiaca", () => {
    expect(dayLabel("2026-02-28", at(2026, 3, 1))).toBe("Včera");
  });
});

describe("fmtWhen", () => {
  it("dnešné udalosti ukáže relatívne", () => {
    expect(fmtWhen(at(2026, 11, 6, 14, 30).toISOString(), NOW)).toBe("teraz");
    expect(fmtWhen(at(2026, 11, 6, 14, 18).toISOString(), NOW)).toBe("pred 12 min");
    expect(fmtWhen(at(2026, 11, 6, 12, 10).toISOString(), NOW)).toBe("pred 2 h");
  });
  it("staršie udalosti ukáže ako čas dňa", () => {
    expect(fmtWhen(at(2026, 11, 5, 21, 34).toISOString(), NOW)).toBe("21:34");
    expect(fmtWhen(at(2026, 11, 1, 8, 5).toISOString(), NOW)).toBe("08:05");
  });
  it("čas v budúcnosti (posun hodín) ukáže ako čas dňa, nie zápornú hodnotu", () => {
    expect(fmtWhen(at(2026, 11, 6, 14, 40).toISOString(), NOW)).toBe("14:40");
  });
});
