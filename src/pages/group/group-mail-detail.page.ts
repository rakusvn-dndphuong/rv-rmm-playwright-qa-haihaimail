import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/**
 * 配信状態 of a group mail, as the app stores it.
 * [repo:haihaiSend/app/common/common_val_mail.inc@10.4.0]
 */
export const MAIL_STATUS = {
  draft: '一時保存中',
  waiting: '配信待ち',
  sending: '配信中',
  done: '配信完了',
  paused: '一時停止中',
  cancelled: 'キャンセル',
} as const;

/**
 * メール詳細 (`action=ViewGroupMail`) — where a mail's state is changed after the wizard closes.
 *
 * 配信中止 is the only way back from 配信待ち, and it returns the mail to 一時保存中 rather than
 * deleting it. A mail already at 配信中 can be neither cancelled nor deleted.
 */
export class GroupMailDetailPage extends BasePage {
  readonly cancelDeliveryLink: Locator;
  readonly sendNowLink: Locator;
  readonly deleteLink: Locator;
  readonly deleteConfirmButton: Locator;
  /** 無効にする — kills an attachment's download URL. There is no way back. */
  readonly disableDownloadLink: Locator;

  constructor(page: Page) {
    super(page);
    this.cancelDeliveryLink = page.getByRole('link', { name: '配信中止' });
    this.sendNowLink = page.getByRole('link', { name: '即時配信' });
    this.deleteLink = page.locator('a[onclick^="openDeleteMailDialog"]').first();
    this.deleteConfirmButton = page.locator('#hmThickBoxBtnDeleteMailSubmit');
    this.disableDownloadLink = page.locator('a[onclick^="disableDownloadUrl"]').first();
  }

  async goto(gid: string, mailId: string): Promise<void> {
    await this.gotoAction('ViewGroupMail', { gid, mid: mailId });
  }

  /** 配信中止 — sends the mail back to 一時保存中. Raises a plain JS confirm. */
  async cancelDelivery(): Promise<void> {
    await this.clickThroughDialogs(this.cancelDeliveryLink);
  }

  /**
   * 無効にする — the only cleanup this suite has for a STORAGE attachment.
   *
   * Deleting the mail or its group leaves the file on the storage service, reachable for 30 days.
   * Disabling the URL is irreversible by design: 「※無効にしたダウンロードURLは有効に戻せません。」
   * [repo:haihaiSend/template/ja_JP/MailAttachmentFile.inc.tpl@10.4.0]
   */
  async disableDownloadUrl(): Promise<void> {
    await this.clickThroughDialogs(this.disableDownloadLink);
  }
}
