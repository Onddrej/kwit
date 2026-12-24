import * as Sentry from "@sentry/nextjs";
import { SENTRY_DSN, SENTRY_ENABLED, SENTRY_ENV, SENTRY_SCRUB } from "@/lib/sentry";

Sentry.init({
  dsn: SENTRY_DSN,
  enabled: SENTRY_ENABLED,
  environment: SENTRY_ENV,
  tracesSampleRate: 0.1,
  dataCollection: { userInfo: false },
  ...SENTRY_SCRUB,
});
