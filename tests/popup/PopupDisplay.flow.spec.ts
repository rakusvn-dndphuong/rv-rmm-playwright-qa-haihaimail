import { expect, test } from '@fixtures/index';
import { RenderedPopup } from '@pages/popup/rendered-popup.page';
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
 * Steps 15-16 are here too. The sheet calls those controls 「thu nhỏ」 and 「phóng to」, which name
 * nothing findable; they are icon buttons whose aria-labels turn out to be 「ポップアップを最小化」
 * and 「ポップアップを開く」. Step 17's 「x」 is not a separate control on this popup — with
 * 閉じるボタンの挙動 left at its default the close affordance *is* the minimise one.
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
      const popup = new RenderedPopup(visitorPage);
      await popup.waitForDisplay();

      // The one on the air is the image kind rather than a form — the class the client puts on the
      // iframe is how the two are told apart from outside.
      await expect(popup.activeWrapper.first().locator('iframe').first()).toHaveClass(/--image/);
      await expect(popup.imageLink).toBeVisible();

      // Step 15: collapse it. Everything but the one control goes away.
      await popup.minimiseButton.click();
      await expect(popup.reopenButton).toBeVisible();
      await expect(popup.imageLink).toBeHidden();

      // Step 16: bring it back.
      await popup.reopenButton.click();
      await expect(popup.imageLink).toBeVisible();
    } finally {
      await visitor.close();
      await host.close();
    }
  });
});
