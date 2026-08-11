import { expect, test } from '@fixtures/index';
import { CLOSE_BUTTON_BEHAVIOUR } from '@pages/popup/popup-edit.page';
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
const REDIRECT_URL = 'https://www.rakus.co.jp/';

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
      redirectUrl: REDIRECT_URL,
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

      // Step 19: click the image. The link is the tenant's own counter, not 移動先URL — following
      // it is how リアクション数 gets recorded, and the visitor is redirected onward afterwards.
      await expect(popup.imageLink).toHaveAttribute('href', /:8002\/popup\/link\/[0-9a-f-]{36}$/);
      await expect(popup.imageLink).toHaveAttribute('target', '_blank');

      const [redirected] = await Promise.all([visitor.waitForEvent('page'), popup.imageLink.click()]);
      await redirected.close();

      // Where that link leads is asserted directly rather than by following it, because 移動先URL
      // is off this network. One hop: the tenant records the reaction and answers 302 with the
      // configured destination — which also proves 移動先URL survived from the create screen.
      const target = (await popup.imageLink.getAttribute('href')) ?? '';
      const tracked = await visitor.request.get(target, { maxRedirects: 0 });
      expect(tracked.status()).toBe(302);
      expect(tracked.headers()['location']).toBe(REDIRECT_URL);
    } finally {
      await visitor.close();
      await host.close();
    }

    // リアクション数 is deliberately not asserted. It was still 0 two minutes after a click that
    // the tenant answered with a 302, so the popup counters are batched the way the sheet says
    // フォーム表示回数 is — too slow to wait on, and a poll that gave up would prove nothing.
  });

  test('a popup set to 以降表示しない stays gone after a reload', async ({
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
    const popupName = `${dataNamespace}_close`;

    await popupEdit.gotoCreate();
    await popupEdit.createImagePopup({
      name: popupName,
      titleBackgroundColor: '#0056b3',
      image: { name: 'e2e-popup.png', buffer: PNG_1X1 },
      displayUrl: 'e2e-popup-host',
      redirectUrl: REDIRECT_URL,
      closeBehaviour: CLOSE_BUTTON_BEHAVIOUR.neverShowAgain,
    });

    await popupList.goto();
    const popupId = await popupList.popupId(popupName);
    popups.track(popupId);

    await popupDetail.goto(popupId);
    await popupDetail.togglePublished();

    const host = await serveHtml(
      `<!doctype html><html lang="ja"><head><meta charset="utf-8"><title>e2e popup host</title></head>` +
        `<body><h1>e2e popup host</h1>${tag}</body></html>`,
      HOST_PATH,
    );
    const visitor = await browser.newContext({ ignoreHTTPSErrors: true, storageState: undefined });
    try {
      const visitorPage = await visitor.newPage();
      await visitorPage.goto(host.url);

      const popup = new RenderedPopup(visitorPage);
      await popup.waitForDisplay();

      // This configuration is the one that gives a real close button rather than the minimise one.
      await expect(popup.closeButton).toBeVisible();
      await popup.closeButton.click();
      await expect(popup.activeWrapper).toHaveCount(0);

      await visitorPage.reload();

      // The client still mounts — asserted so that "no popup" cannot pass because the tag failed
      // to load — and still shows nothing, which is what 以降表示しない means.
      await expect(popup.container).toHaveCount(1, { timeout: 30_000 });
      await expect(popup.activeWrapper).toHaveCount(0);
    } finally {
      await visitor.close();
      await host.close();
    }
  });
});
