import { expect, test } from '@fixtures/index';
import { serveHtml } from '@utils/local-page-host';

/**
 * Manual module 18, steps 12 onward — the half that happens on the visitor's page.
 *
 * The manual tester pastes the 共通タグ into a `common.html` they keep by hand and watches the
 * popup appear. This spec builds that page instead: it reads the tag off 各種設定 > タグ設定,
 * serves it from 127.0.0.1 for the length of the test, and visits it with no session.
 *
 * What this proves that the administration spec cannot: a published popup, matched by its
 * 表示するWebページのURL rule, actually reaches a page carrying the tag and renders there.
 *
 * Still out of reach: the minimise, maximise and close icons of steps 15-21. They are icon-only
 * controls the sheet names in Vietnamese, and nothing in this repo has established what they are.
 */
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const HOST_PATH = '/e2e-popup-host.html';

test.describe('popup display', () => {
  test('a published popup renders on a page carrying the common tag', async ({
    browser,
    settingTag,
    popupEdit,
    popupList,
    popupDetail,
    popups,
    dataNamespace,
  }) => {
    test.slow();

    const tag = await settingTag.commonTag();
    expect(tag).toContain('haihai.inquiry_popup.client.js');

    const popupName = `${dataNamespace}_display`;
    await popupEdit.gotoCreate();
    await popupEdit.createImagePopup({
      name: popupName,
      titleBackgroundColor: '#0056b3',
      image: { name: 'e2e-popup.png', buffer: PNG_1X1 },
      // Matched with を含む, so any URL whose path carries this wins — including the one served below.
      displayUrl: 'e2e-popup-host',
      redirectUrl: 'https://www.rakus.co.jp/',
    });

    await popupList.goto();
    const popupId = await popupList.popupId(popupName);
    popups.track(popupId);

    await popupDetail.goto(popupId);
    await popupDetail.togglePublished();
    expect(await popupDetail.status()).toBe('公開'); // [Screenshot: action=ViewPopup 2026-08-10]

    const host = await serveHtml(
      `<!doctype html><html lang="ja"><head><meta charset="utf-8"><title>e2e popup host</title></head>` +
        `<body><h1>e2e popup host</h1>${tag}</body></html>`,
      HOST_PATH,
    );

    // A visitor, with no tenant session and nothing of the admin UI about them.
    const visitor = await browser.newContext({ ignoreHTTPSErrors: true, storageState: undefined });
    try {
      const visitorPage = await visitor.newPage();
      await visitorPage.goto(host.url);

      // The client mounts the popup into a div of its own and shows it in an iframe.
      // [Screenshot: rendered popup on the hosted page 2026-08-10 — iframe title, verbatim]
      const popupFrame = visitorPage.locator('iframe[title="ポップアップ"]');
      await expect(popupFrame.first()).toBeAttached({ timeout: 30_000 });

      const container = visitorPage.locator('div[id^="js-popup__div"]');
      await expect(container).toBeAttached();

      // The one on the air is the image kind rather than a form — the class the client puts on the
      // iframe is how the two are told apart from outside.
      const active = container.locator('div[id^="js-popup__iframe-"][class*="--is-active"]');
      await expect(active.first()).toBeVisible();
      await expect(active.first().locator('iframe').first()).toHaveClass(/--image/);
    } finally {
      await visitor.close();
      await host.close();
    }
  });
});
