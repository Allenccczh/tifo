// Must be imported before any other module so Sentry can auto-instrument them.
// `dotenv/config` loads .env locally (no-op when the file is absent, e.g. in
// production where env vars come from the container); it never overrides
// variables already present in the environment.
import 'dotenv/config';
import { initSentry } from './common/sentry/sentry';

export const sentryEnabled = initSentry();
