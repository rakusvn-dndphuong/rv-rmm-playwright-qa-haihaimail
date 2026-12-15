import { expect, test } from '@fixtures/index';
import { DELIVERY_GROUP } from '@pages/group/group-list.page';
import { MAIL_FORMAT } from '@pages/group/group-mail-wizard.page';

const GID = DELIVERY_GROUP.importantFunctionTest1.gid;

/**
 * Manual module 2 items 2-14 — the wizard with the other two mail formats. Item 1 is
 * `GroupMailDraft`; everything past 一時保存 stays manual.
 */
test.describe('group mail formats', () => {
  test('each format gives STEP1 the editor it needs', async ({ groupMailWizard }) => {
    test.slow();

    // Visibility, not presence: STEP1 ships every editor and shows one.
    // [LiveDOM:action=StartEditGroupMail STEP1 per format, 2026-08-19]
    await groupMailWizard.goto(GID);
    await groupMailWizard.selectMailFormat(MAIL_FORMAT.htmlResponsiveEditor);
    await expect(groupMailWizard.htmlBodyFrame).toBeVisible();
    await expect(groupMailWizard.preheader).toBeVisible();
    await expect(groupMailWizard.htmlBody).toBeHidden();

    await groupMailWizard.goto(GID);
    await groupMailWizard.selectMailFormat(MAIL_FORMAT.htmlSource);
    await expect(groupMailWizard.htmlBody).toBeVisible();
    await expect(groupMailWizard.preheader).toBeVisible();
    await expect(groupMailWizard.htmlBodyFrame).toBeHidden();

    // プリヘッダー is HTML-only.
    await groupMailWizard.goto(GID);
    await groupMailWizard.selectMailFormat(MAIL_FORMAT.text);
    await expect(groupMailWizard.body).toBeVisible();
    await expect(groupMailWizard.preheader).toBeHidden();
    await expect(groupMailWizard.htmlBody).toBeHidden();
  });

  test('an HTML mail can be saved as a draft', async ({
    groupMailWizard,
    groupMailList,
    groupMailDrafts,
    dataNamespace,
  }) => {
    test.slow();

    const subject = `${dataNamespace} html mail`;

    await groupMailList.gotoDrafts(GID);
    const before = await groupMailList.listedMailIds();

    await groupMailWizard.goto(GID);
    await groupMailWizard.selectMailFormat(MAIL_FORMAT.htmlSource);
    await groupMailWizard.fillHtmlSourceMail(
      subject,
      '<html><body><p>Written by the E2E suite. Saved as a draft, never sent.</p></body></html>',
    );
    await groupMailWizard.saveDraftAndClose();

    await groupMailList.gotoDrafts(GID);
    const after = await groupMailList.listedMailIds();
    const created = after.filter((id) => !before.includes(id));

    expect(created).toHaveLength(1);
    groupMailDrafts.track({ gid: GID, mailId: created[0] ?? '' });

    await expect(groupMailList.rowBySubject(subject)).toBeVisible();
    await expect(groupMailList.rowBySubject(subject)).toContainText('一時保存中');
  });
});
