/**
 * The screen the app puts up when it decides a client is coming at it too fast.
 * [Screenshot: live tenant 2026-08-12, h1 of the blocking page]
 */
export const THROTTLED_HEADING = '問題が発生したようです。';

const ATTEMPTS = 3;
const BACKOFF_MS = 30_000;

function isThrottle(error: unknown): boolean {
  return error instanceof Error && error.message.includes(THROTTLED_HEADING);
}

/**
 * Runs a teardown step, waiting the app out when it is the throttle that refused.
 *
 * `BasePage.gotoAction` already retries a blocked read once after 20s, and that is enough during a
 * test. It is not enough in teardown at the end of a long run: measured 2026-08-19, three attempts
 * in a row met `問題が発生したようです。` on `action=PopupList`, each leaving a popup behind, and the
 * next test then failed on strict mode against two popups. Nothing recovers on its own, because a
 * tracker reports its failure as a warning rather than raising.
 *
 * Only a throttle is retried. Any other failure is the caller's to report, immediately — retrying a
 * genuine error just delays the message by a minute and a half.
 */
export async function retryOnThrottle<T>(
  what: string,
  step: () => Promise<T>,
  options: { attempts?: number; backoffMs?: number } = {},
): Promise<T> {
  const attempts = options.attempts ?? ATTEMPTS;
  const backoffMs = options.backoffMs ?? BACKOFF_MS;

  for (let attempt = 1; ; attempt += 1) {
    try {
      return await step();
    } catch (error) {
      if (!isThrottle(error) || attempt === attempts) {
        throw error;
      }
      console.warn(
        `[teardown] ${what} was blocked by the app (attempt ${attempt}/${attempts}); ` +
          `waiting ${backoffMs / 1000}s`,
      );
      await new Promise((resolve) => setTimeout(resolve, backoffMs));
    }
  }
}
