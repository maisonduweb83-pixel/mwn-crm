import * as Sentry from '@sentry/react';

const dsn = import.meta.env.VITE_SENTRY_DSN ?? '';

export const isMonitoringEnabled = Boolean(dsn);

export function initMonitoring(): void {
  if (!isMonitoringEnabled) return;
  try {
    Sentry.init({
      dsn,
      environment: import.meta.env.MODE,
      tracesSampleRate: 0.1,
      replaysSessionSampleRate: 0,
      replaysOnErrorSampleRate: 1.0,
    });
  } catch (e) {
    console.warn('[MDWN] monitoring init failed', e);
  }
}

export function captureError(error: unknown, context?: Record<string, unknown>): void {
  if (isMonitoringEnabled) {
    try {
      Sentry.captureException(error, { extra: context });
      return;
    } catch {
      // fall through
    }
  }
  console.error('[MDWN] captured error', error, context);
}

export { Sentry };
