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

export const env = {
  hostname: required('TEST_HOSTNAME'),
  /** Path segment that identifies the tenant, for example `TTAccount02`. */
  tenantPath: required('TEST_LOGIN_URL'),
  username: required('TEST_USERNAME'),
  password: required('TEST_PASSWORD'),
} as const;

export const TENANT_BASE_URL = `https://${env.hostname}/${env.tenantPath}/`;
export const ADMIN_BASE_URL = `https://${env.hostname}/admin/`;
export const API_BASE_URL = `${TENANT_BASE_URL}api/v1/`;

/** Storage state written by tests/setup/auth.setup.ts and shared by every worker. */
export const STORAGE_STATE = 'playwright/.auth/tenant.json';

/**
 * The app routes through a front controller — `index.php?action=<X>` — rather than by path.
 * Jumping straight to an action is cheaper and far less brittle than clicking down menus.
 */
export function actionUrl(action: string, params: Record<string, string | number> = {}): string {
  const url = new URL('index.php', TENANT_BASE_URL);
  url.searchParams.set('action', action);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}
