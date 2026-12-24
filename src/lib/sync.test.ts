import { describe, expect, it } from "vitest";
import { errorKind, failureReason, sameContent } from "./sync";

describe("errorKind", () => {
  it("bez odpovede servera je to výpadok siete", () => {
    expect(errorKind({ message: "TypeError: Failed to fetch", code: "", status: 0 })).toBe("network");
    expect(errorKind({ message: "x" })).toBe("network");
  });
  it("dočasné chyby servera sa skúšajú znova, aj keď majú kód", () => {
    expect(errorKind({ message: "schema cache", code: "PGRST002", status: 503 })).toBe("transient");
    expect(errorKind({ message: "bad gateway", status: 502 })).toBe("transient");
    expect(errorKind({ message: "JWT expired", code: "PGRST301", status: 401 })).toBe("transient");
    expect(errorKind({ message: "too many", status: 429 })).toBe("transient");
    expect(errorKind({ message: "statement timeout", code: "57014", status: 400 })).toBe("transient");
    expect(errorKind({ message: "deadlock", code: "40P01", status: 400 })).toBe("transient");
  });
  it("odmietnutie serverom je trvalé", () => {
    expect(errorKind({ message: "neplatný odkaz", code: "P0001", status: 400 })).toBe("permanent");
    expect(errorKind({ message: "check constraint", code: "23514", status: 400 })).toBe("permanent");
    expect(errorKind({ message: "no function", code: "PGRST202", status: 404 })).toBe("permanent");
  });
});

describe("failureReason", () => {
  it("prekladá známe chyby", () => {
    expect(failureReason("neplatný odkaz")).toMatch(/Odkaz skupiny/);
    expect(failureReason('violates check constraint "transactions_title_len"')).toMatch(/dlhý/);
    expect(failureReason("meno už existuje")).toMatch(/už je v skupine/);
    expect(failureReason("Could not find the function public.rename_member(p_id, p_name, p_token) in the schema cache")).toMatch(/nepodporuje/);
    expect(failureReason('new row violates check constraint "transactions_type_check"')).toMatch(/výbery hotovosti/);
    expect(failureReason('violates check constraint "members_iban_shape"')).toBe("IBAN nie je platný.");
    expect(failureReason("čokoľvek iné")).toBe("Server zmenu odmietol.");
  });
});

describe("sameContent", () => {
  const tx = { id: "1", type: "expense", title: "Večera", date: "2026-07-12", amount: 4850, payers: [{ memberId: "a", amount: 4850 }], splitMode: "equal", shares: [{ memberId: "a", value: 1 }], updatedAt: "x" };
  it("ignoruje autora a časy, chýbajúce pole je to isté ako null", () => {
    expect(sameContent(tx, { ...tx, updatedAt: "y", updatedBy: "b", note: null, category: undefined })).toBe(true);
  });
  it("zachytí zmenu sumy aj delenia", () => {
    expect(sameContent(tx, { ...tx, amount: 5000 })).toBe(false);
    expect(sameContent(tx, { ...tx, shares: [{ memberId: "a", value: 0 }] })).toBe(false);
  });
  it("nezáleží na poradí kľúčov, databáza ich v platiteľoch a podieloch zoradí po svojom", () => {
    expect(sameContent(tx, { ...tx, payers: [{ amount: 4850, memberId: "a" }], shares: [{ value: 1, memberId: "a" }] })).toBe(true);
  });
  it("poradie platiteľov a príznak hotovosti sú zmena obsahu", () => {
    const two = [{ memberId: "a", amount: 1 }, { memberId: "b", amount: 2 }];
    expect(sameContent({ ...tx, payers: two }, { ...tx, payers: [...two].reverse() })).toBe(false);
    expect(sameContent(tx, { ...tx, payers: [{ memberId: "a", amount: 4850, cash: true }] })).toBe(false);
  });
});
