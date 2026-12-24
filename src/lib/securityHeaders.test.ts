import { describe, expect, it } from "vitest";
import { contentSecurityPolicy } from "./securityHeaders";

const base = { supabaseUrl: "https://abc.supabase.co/", sentryDsn: "https://kluc@o1.ingest.de.sentry.io/42" };
const rule = (csp: string, name: string) => csp.split("; ").find((r) => r.startsWith(name + " "));

describe("contentSecurityPolicy", () => {
  it("dáta smú odísť len na servery, ktoré appka používa", () => {
    expect(rule(contentSecurityPolicy({ dev: false, ...base }), "connect-src")).toBe("connect-src 'self' https://abc.supabase.co https://o1.ingest.de.sentry.io https://open.er-api.com");
  });
  it("výnimky pre vývoj sa nedostanú na produkciu", () => {
    expect(contentSecurityPolicy({ dev: false, ...base })).not.toMatch(/unsafe-eval|ws:|vercel-scripts/);
    expect(contentSecurityPolicy({ dev: true, ...base })).toMatch(/'unsafe-eval'/);
  });
  it("stránka sa nedá vložiť do cudzej", () => {
    expect(rule(contentSecurityPolicy({ dev: false, ...base }), "frame-ancestors")).toBe("frame-ancestors 'none'");
  });
});
