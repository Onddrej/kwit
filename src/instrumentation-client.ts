import * as Sentry from "@sentry/nextjs";
import { SENTRY_DSN, SENTRY_ENABLED, SENTRY_ENV, SENTRY_SCRUB } from "@/lib/sentry";

Sentry.init({
  dsn: SENTRY_DSN,
  enabled: SENTRY_ENABLED,
  environment: SENTRY_ENV,
  // appka má málo návštev, preto sledujeme výkon každej; pri väčšej návštevnosti znížiť
  tracesSampleRate: 1.0,
  // neposielame IP adresu ani iné údaje o používateľovi
  dataCollection: { userInfo: false },
  ...SENTRY_SCRUB,
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
