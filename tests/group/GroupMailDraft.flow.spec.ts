import { expect, test } from '@fixtures/index';
import { DELIVERY_GROUP } from '@pages/group/group-list.page';
import { MAIL_FORMAT } from '@pages/group/group-mail-wizard.page';

const GID = DELIVERY_GROUP.importantFunctionTest1.gid;

/**
 * Manual module 2 (group mail delivery) — the wizard up to and including 一時保存.
 *
 * Sending is out of scope on purpose. The delivery list of this group points at real inboxes the
 * team also reads by hand, and a suite that sends on every run turns into a spam source. What the
 * manual cases verify after a send —受信確認, 効果測定 counts, per-handset rendering — stays manual;
 * COVERAGE.md says so rather than implying it is covered.
 */
test.describe('group mail wizard', () => {
  test('the format dialog offers three formats and blocks the page until answered', async ({ groupMailWizard }) => {
    await groupMailWizard.goto(GID);

    // Radios are hidden behind card labels, so assert on the labels the user actually clicks.
    for (const format of Object.values(MAIL_FORMAT)) {
      await expect(groupMailWizard.formatDialog.locator(`label[for="${format}"]`)).toBeVisible();
    }

    // And no more than three. Without this the spec would stay green if a fourth card came back,
    // which is exactly what happened between 2026-08-12 and 2026-08-18: use_ai_html appeared,
    // arrived preselected, and then went away again.
    await expect(groupMailWizard.formatDialog.locator('input[type=radio]')).toHaveCount(
      Object.keys(MAIL_FORMAT).length,
    );

    // Which format arrives preselected is deliberately not pinned. It has changed twice already,
    // and an assertion on it fails for a reason nobody needs to hear about. What stays true is that
    // the dialog never opens with nothing chosen.
    await expect(groupMailWizard.formatDialog.locator('input[type=radio]:checked')).toHaveCount(1);
    await expect(groupMailWizard.deliveryLanguage).toBeVisible();
  });

  test('STEP1 requires a subject, a From address and a body', async ({ groupMailWizard }) => {
    await groupMailWizard.goto(GID);
    await groupMailWizard.selectMailFormat(MAIL_FORMAT.text);

    await expect(groupMailWizard.subject).toBeVisible();
    await expect(groupMailWizard.fromAddress).toBeVisible();
    await expect(groupMailWizard.body).toBeVisible();

    // Both arrive ticked, which is worth pinning — a later release flipping either default would
    // silently change what every generated mail does.
    await expect(groupMailWizard.publishToBackNumberCheckbox).toBeChecked();
    await expect(groupMailWizard.rankingTargetCheckbox).toBeChecked();

    // The From select opens on the placeholder plus at least one real address.
    const fromOptions = await groupMailWizard.fromAddressOptions();
    expect(fromOptions.length).toBeGreaterThan(1);
    expect(fromOptions[0]).toContain('選択してください');
  });

  test('a text mail can be saved as a draft', async ({
    groupMailWizard,
    groupMailList,
    groupMailDrafts,
    dataNamespace,
  }) => {
    test.slow();

    const subject = `${dataNamespace} text mail`;

    await groupMailList.gotoDrafts(GID);
    const before = await groupMailList.listedMailIds();

    await groupMailWizard.goto(GID);
    await groupMailWizard.selectMailFormat(MAIL_FORMAT.text);
    await groupMailWizard.fillTextMail(subject, 'Body written by the E2E suite. Saved as a draft, never sent.');
    await groupMailWizard.saveDraftAndClose();

    await groupMailList.gotoDrafts(GID);
    const after = await groupMailList.listedMailIds();
    const created = after.filter((id) => !before.includes(id));

    expect(created).toHaveLength(1);
    // Registered before any further assertion so teardown removes it whatever happens next.
    groupMailDrafts.track({ gid: GID, mailId: created[0] ?? '' });

    // Status is asserted inside this mail's own row — 一時保存中 appears on every draft, so a
    // page-wide match would pass no matter what happened to ours.
    await expect(groupMailList.rowBySubject(subject)).toBeVisible();
    await expect(groupMailList.rowBySubject(subject)).toContainText('一時保存中');
  });
});
