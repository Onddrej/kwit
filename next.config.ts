import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
};

export default withSentryConfig(nextConfig, {
  org: "ondrej-6i",
  project: "kwit",
  // source mapy sa nahrávajú, len keď je nastavený SENTRY_AUTH_TOKEN (na Verceli); bez neho build prejde bez nich
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
});
