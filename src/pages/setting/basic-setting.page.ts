import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/** The two options 配信リストを確定するタイミング actually offers. There is no third. */
export const DELIVERY_LIST_TIMING = {
  atMailCreation: 'メール作成時',
  justBeforeDelivery: '配信直前',
} as const;

export type DeliveryListTiming = (typeof DELIVERY_LIST_TIMING)[keyof typeof DELIVERY_LIST_TIMING];

/** Every part of 配信禁止時間帯 reads `-1` while the window is unset. */
export const BAN_TIME_UNSET = '-1';

export type BanDeliveryWindow = { startHour: string; startMinute: string; endHour: string; endMinute: string };

/**
 * 基本設定 (`action=EditBasicSetting`) — system settings for the tenant.
 *
 * Reached through 各種設定 → システム設定 → 基本設定, but a direct action URL works too. Note there
 * is **no confirmation screen**: pressing 変更 posts straight to `EditBasicSettingExe` and writes.
 */
export class BasicSettingPage extends BasePage {
  readonly saveButton: Locator;
  /** Required field, re-validated on every save even when nothing about it changed. */
  readonly notificationMailAddress: Locator;
  readonly apiToken: Locator;
  readonly banStartHour: Locator;
  readonly banStartMinute: Locator;
  readonly banEndHour: Locator;
  readonly banEndMinute: Locator;

  constructor(page: Page) {
    super(page);
    this.saveButton = page.getByRole('button', { name: '変更' });
    this.notificationMailAddress = page.locator('#admin_mailaddr');
    this.apiToken = page.locator('#api_token_txt');
    this.banStartHour = page.locator('#banDeliverStimeH');
    this.banStartMinute = page.locator('#banDeliverStimeM');
    this.banEndHour = page.locator('#banDeliverEtimeH');
    this.banEndMinute = page.locator('#banDeliverEtimeM');
  }

  async goto(): Promise<void> {
    await this.gotoAction('EditBasicSetting');
  }

  /**
   * Scopes a lookup to one settings row.
   *
   * This page carries eight radios labelled する/しない. An unscoped
   * `getByRole('radio', { name: 'しない' })` is therefore ambiguous, and picking the wrong one
   * silently changes login-level IP restrictions instead of the API setting.
   */
  row(headerText: string): Locator {
    return this.page.locator('tr', { has: this.page.locator('th', { hasText: headerText }) });
  }

  timingOption(timing: DeliveryListTiming): Locator {
    return this.page.getByRole('radio', { name: timing });
  }

  /** Radio for API IPアドレス制限, scoped to its own row. */
  apiIpRestrictionOption(enabled: boolean): Locator {
    return this.row('API IPアドレス制限').getByRole('radio', { name: enabled ? 'する' : 'しない' });
  }

  async currentTiming(): Promise<DeliveryListTiming> {
    return (await this.timingOption(DELIVERY_LIST_TIMING.atMailCreation).isChecked())
      ? DELIVERY_LIST_TIMING.atMailCreation
      : DELIVERY_LIST_TIMING.justBeforeDelivery;
  }

  async selectTiming(timing: DeliveryListTiming): Promise<void> {
    await this.timingOption(timing).check();
  }

  /** Saves the whole form. One click is one write — there is nothing to confirm afterwards. */
  async save(): Promise<void> {
    await this.clickThroughDialogs(this.saveButton);
  }

  async banDeliveryWindow(): Promise<BanDeliveryWindow> {
    return {
      startHour: await this.banStartHour.inputValue(),
      startMinute: await this.banStartMinute.inputValue(),
      endHour: await this.banEndHour.inputValue(),
      endMinute: await this.banEndMinute.inputValue(),
    };
  }

  async setBanDeliveryWindow(window: BanDeliveryWindow): Promise<void> {
    await this.banStartHour.selectOption(window.startHour);
    await this.banStartMinute.selectOption(window.startMinute);
    await this.banEndHour.selectOption(window.endHour);
    await this.banEndMinute.selectOption(window.endMinute);
  }
}
