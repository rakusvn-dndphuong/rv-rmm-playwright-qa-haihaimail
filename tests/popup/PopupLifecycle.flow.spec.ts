import { expect, test } from '@fixtures/index';

/**
 * Manual module 18 — ポップアップ管理, the administration half.
 *
 * The manual module registers two popups per run, uploads an image alongside each, and never
 * deletes any of it. This spec creates one, checks how it lands, and removes it in teardown.
 *
 * What is deliberately not here: the display half. A popup only renders on a page carrying the
 * tenant's 共通タグ, which the manual tester pastes into a `common.html` they maintain by hand.
 * Until this repo serves such a page, steps 12-21 — the minimise, maximise and close icons, and
 * the reaction counters they drive — cannot be reached. `docs/next-modules-plan.md` has the sketch.
 */
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

test.describe('popup lifecycle', () => {
  test('an image popup is created unpublished and leaves nothing behind', async ({
    popupList,
    popupEdit,
    popupDetail,
    popups,
    dataNamespace,
  }) => {
    test.slow();

    const popupName = `${dataNamespace}_popup18`;
    const imageName = 'e2e-popup.png';

    await popupEdit.gotoCreate();
    await popupEdit.createImagePopup({
      name: popupName,
      titleBackgroundColor: '#0056b3',
      image: { name: imageName, buffer: PNG_1X1 },
      displayUrl: 'e2e-popup-host',
      redirectUrl: 'https://www.rakus.co.jp/',
    });

    await popupList.goto();
    const popupId = await popupList.popupId(popupName);
    popups.track(popupId);

    // 表示する内容 shows the uploaded file for an image popup, and the linked form's name for a
    // form popup — the column is how the two kinds are told apart in the list.
    expect(await popupList.rowValues(popupName)).toEqual({
      status: '非公開',
      content: imageName,
      reactions: 0,
    });

    await popupDetail.goto(popupId);
    expect(await popupDetail.status()).toBe('非公開');
    await expect(popupDetail.publishSwitch).toBeVisible();

    await popupList.deletePopup(popupId);

    // Two assertions rather than one. `not.toContain` on its own is satisfied by an empty list,
    // which is what a page read a moment too early returns — so the surviving popups have to be
    // named as well, or the deletion check passes without having checked anything.
    const remaining = await popupList.names();
    expect(remaining).not.toContain(popupName);
    expect(remaining.length).toBeGreaterThan(0);
  });
});
