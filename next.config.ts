import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import { securityHeaders } from "./src/lib/securityHeaders";
import { SENTRY_DSN } from "./src/lib/sentry";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  headers: async () => [
    {
      source: "/(.*)",
      headers: securityHeaders({ dev: process.env.NODE_ENV === "development", supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL, sentryDsn: SENTRY_DSN }),
    },
  ],
};

export default withSentryConfig(nextConfig, {
  org: "ondrej-6i",
  project: "kwit",
  // source mapy sa nahrávajú, len keď je nastavený SENTRY_AUTH_TOKEN (na Verceli); bez neho build prejde bez nich
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
});
