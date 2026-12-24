/** Bezpečnostné hlavičky všetkých odpovedí (používa ich next.config.ts). */

const origin = (url: string | undefined) => (url ? new URL(url).origin : "");

/**
 * Odkiaľ smie stránka načítavať a kam smie posielať dáta. Kostry obrazoviek sú statické, preto sa skripty nedajú
 * podpisovať jednorazovým kľúčom (nonce) a vložené skripty Next.js potrebujú 'unsafe-inline'. Hlavná ochrana je
 * v connect-src: dáta zo zariadenia sa nedajú odoslať na cudziu adresu.
 */
export function contentSecurityPolicy({ dev, supabaseUrl, sentryDsn }: { dev: boolean; supabaseUrl?: string; sentryDsn: string }): string {
  const rules: Record<string, string[]> = {
    "default-src": ["'self'"],
    // React vo vývoji potrebuje eval, Speed Insights má vo vývoji skript na inej adrese
    "script-src": ["'self'", "'unsafe-inline'", ...(dev ? ["'unsafe-eval'", "https://va.vercel-scripts.com"] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:"],
    "font-src": ["'self'"],
    "connect-src": ["'self'", origin(supabaseUrl), origin(sentryDsn), "https://open.er-api.com", ...(dev ? ["ws:"] : [])],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  return Object.entries(rules).map(([k, v]) => `${k} ${v.filter(Boolean).join(" ")}`).join("; ");
}

export const securityHeaders = (o: Parameters<typeof contentSecurityPolicy>[0]) => [
  { key: "Content-Security-Policy", value: contentSecurityPolicy(o) },
  // adresa /join/<token> je prístup do skupiny, inam ide najviac doména
  { key: "Referrer-Policy", value: "strict-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];
