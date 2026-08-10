import { config as loadDotEnv } from 'dotenv';

loadDotEnv();

/**
 * Reads a required environment variable. Missing values stop the run immediately with a
 * message that says what to do, instead of failing later somewhere confusing.
 */
function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing environment variable ${name}. Copy env.example to .env and fill it in.`);
  }
  return value;
}

/**
 * Read on access, not on import.
 *
 * Anything that imports this module — `playwright.config.ts` included — would otherwise throw
 * before the runner starts, which takes the browser-free `unit` project down with it. A test that
 * genuinely needs the tenant still fails on the first read, with the same message.
 */
export const env = {
  get hostname() {
    return required('TEST_HOSTNAME');
  },
  /** Path segment that identifies the tenant, for example `TTAccount02`. */
  get tenantPath() {
    return required('TEST_LOGIN_URL');
  },
  get username() {
    return required('TEST_USERNAME');
  },
  get password() {
    return required('TEST_PASSWORD');
  },
} as const;

export const urls = {
  get tenant() {
    return `https://${env.hostname}/${env.tenantPath}/`;
  },
  get api() {
    return `${urls.tenant}api/v1/`;
  },
} as const;

/** Storage state written by tests/setup/auth.setup.ts and shared by every worker. */
export const STORAGE_STATE = 'playwright/.auth/tenant.json';

/**
 * The app routes through a front controller — `index.php?action=<X>` — rather than by path.
 * Jumping straight to an action is cheaper and far less brittle than clicking down menus.
 */
export function actionUrl(action: string, params: Record<string, string | number> = {}): string {
  const url = new URL('index.php', urls.tenant);
  url.searchParams.set('action', action);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}
