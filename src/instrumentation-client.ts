import * as Sentry from "@sentry/nextjs";
import { SENTRY_DSN, SENTRY_ENABLED, SENTRY_ENV, scrubUrl } from "@/lib/sentry";

/** Vyčistí adresy v udalosti (chyba aj záznam výkonu), kým odíde zo zariadenia. */
function scrubEvent<T extends { request?: { url?: string }; transaction?: string }>(event: T): T {
  if (event.request?.url) event.request.url = scrubUrl(event.request.url);
  if (event.transaction) event.transaction = scrubUrl(event.transaction);
  return event;
}

Sentry.init({
  dsn: SENTRY_DSN,
  enabled: SENTRY_ENABLED,
  environment: SENTRY_ENV,
  // appka má málo návštev, preto sledujeme výkon každej; pri väčšej návštevnosti znížiť
  tracesSampleRate: 1.0,
  // neposielame IP adresu ani iné údaje o používateľovi
  dataCollection: { userInfo: false },
  beforeSend: (event) => scrubEvent(event),
  beforeSendTransaction: (event) => scrubEvent(event),
  beforeBreadcrumb(crumb) {
    for (const key of ["url", "from", "to"]) {
      const v = crumb.data?.[key];
      if (typeof v === "string") crumb.data![key] = scrubUrl(v);
    }
    return crumb;
  },
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
