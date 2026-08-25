import { expect, test } from '@playwright/test';

import { THROTTLED_HEADING, retryOnThrottle } from '@utils/throttle';

const NO_WAIT = { backoffMs: 0 };

function throttleError(): Error {
  return new Error(`action=PopupList came back as ${THROTTLED_HEADING} — the app is refusing this client`);
}

test.describe('retryOnThrottle', () => {
  test('returns the first result when nothing is blocked', async () => {
    let calls = 0;
    const result = await retryOnThrottle(
      'step',
      () => {
        calls += 1;
        return Promise.resolve('done');
      },
      NO_WAIT,
    );

    expect(result).toBe('done');
    expect(calls).toBe(1);
  });

  test('retries a throttle and returns once it clears', async () => {
    let calls = 0;
    const result = await retryOnThrottle(
      'step',
      () => {
        calls += 1;
        return calls === 1 ? Promise.reject(throttleError()) : Promise.resolve('done');
      },
      NO_WAIT,
    );

    expect(result).toBe('done');
    expect(calls).toBe(2);
  });

  test('gives up after the last attempt and rethrows the throttle', async () => {
    let calls = 0;
    await expect(
      retryOnThrottle(
        'step',
        () => {
          calls += 1;
          return Promise.reject(throttleError());
        },
        { attempts: 3, backoffMs: 0 },
      ),
    ).rejects.toThrow(THROTTLED_HEADING);

    expect(calls).toBe(3);
  });

  /** The point of the whole helper: a real failure must not be delayed by a minute and a half. */
  test('does not retry a failure that is not the throttle', async () => {
    let calls = 0;
    await expect(
      retryOnThrottle(
        'step',
        () => {
          calls += 1;
          return Promise.reject(new Error('locator.click: Timeout 15000ms exceeded'));
        },
        NO_WAIT,
      ),
    ).rejects.toThrow('Timeout 15000ms');

    expect(calls).toBe(1);
  });
});
