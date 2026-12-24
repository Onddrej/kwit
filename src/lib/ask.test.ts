import { afterEach, describe, expect, it } from "vitest";
import { answer, ask, currentQuestion } from "./ask";

afterEach(() => answer(false));

describe("ask", () => {
  it("vráti odpoveď a otázku zavrie", async () => {
    const yes = ask({ title: "A", yes: "Áno" });
    expect(currentQuestion()?.title).toBe("A");
    answer(true);
    await expect(yes).resolves.toBe(true);
    expect(currentQuestion()).toBeNull();
  });

  it("nová otázka nahradí starú, ktorá sa berie ako nesúhlas", async () => {
    const first = ask({ title: "A", yes: "Áno" });
    const second = ask({ title: "B", yes: "Áno" });
    await expect(first).resolves.toBe(false);
    answer(true);
    await expect(second).resolves.toBe(true);
  });

  it("odpoveď bez otázky nič nerobí a neprejde na ďalšiu", async () => {
    answer(true);
    const q = ask({ title: "A", yes: "Áno" });
    answer(false);
    answer(true);
    await expect(q).resolves.toBe(false);
  });
});
