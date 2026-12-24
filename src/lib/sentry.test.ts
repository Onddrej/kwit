import { describe, expect, it } from "vitest";
import { scrub, scrubUrl } from "./sentry";

const token = "ab12".repeat(16);

describe("scrub", () => {
  it("odstráni token skupiny z ktoréhokoľvek miesta udalosti", () => {
    const event = {
      request: { url: `https://kwit.app/join/${token}`, headers: { Referer: `https://kwit.app/join/${token}?x=1` } },
      contexts: { nextjs: { request_path: `/join/${token}`, router_path: "/join/[token]" } },
      exception: { values: [{ type: "Error", value: `zlyhalo /join/${token}`, stacktrace: { frames: [{ filename: "app:///_next/chunks/a.js", lineno: 3 }] } }] },
      spans: [{ name: `GET /join/${token}`, attributes: { "url.full": `https://kwit.app/join/${token}`, "url.path": `%2Fjoin%2F${token}` } }],
    };
    const out = scrub(event);
    expect(JSON.stringify(out)).not.toContain(token.slice(0, 20));
    expect(out.contexts.nextjs).toEqual({ request_path: "/join/[token]", router_path: "/join/[token]" });
    expect(out.exception.values[0].stacktrace).toEqual(event.exception.values[0].stacktrace);
  });
  it("odstráni prihlasovacie tokeny, ostatné parametre nechá", () => {
    expect(scrub("https://kwit.app/profile#access_token=eyJh.abc&expires_in=3600&refresh_token=xyz")).toBe("https://kwit.app/profile#access_token=[skryté]&expires_in=3600&refresh_token=[skryté]");
    expect(scrub({ query_string: "code=tajne&tab=1" })).toEqual({ query_string: "code=[skryté]&tab=1" });
  });
  it("trace id, čísla a prázdne hodnoty ostanú bez zmeny", () => {
    const v = { trace_id: "0123456789abcdef0123456789abcdef", n: 1, ok: true, none: null, un: undefined };
    expect(scrub(v)).toEqual(v);
  });
});

describe("scrubUrl", () => {
  it("odstráni token, parametre aj hash", () => {
    expect(scrubUrl(`https://kwit.app/join/${token}?a=1#b`)).toBe("https://kwit.app/join/[token]");
  });
});
