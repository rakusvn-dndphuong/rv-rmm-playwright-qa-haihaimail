import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/**
 * 判定基準. The sheet calls the second one 「ユニーククリック率」; the screen says 「クリック率」.
 * [LiveDOM:action=StartEditABTest&gid=3, input[name="measure_type"], 2026-08-19]
 */
export const AB_MEASURE_TYPE = {
  /** 開封率 — arrives selected. */
  openRate: '1',
  /** クリック率. */
  clickRate: '2',
} as const;

export type AbMeasureType = (typeof AB_MEASURE_TYPE)[keyof typeof AB_MEASURE_TYPE];

/**
 * Ａ/Ｂテストの新規作成 — STEP1, at `action=StartEditABTest&gid=<gid>` (`EditABTest` alone is a 404).
 *
 * Nothing here submits: 次へ and 一時保存して閉じる both save a record into a shared group.
 */
export class AbTestWizardPage extends BasePage {
  readonly testName: Locator;
  /** テスト比率 is a jQuery UI slider; the posted value sits in a hidden input. */
  readonly ratioSlider: Locator;
  readonly ratioValue: Locator;
  readonly ratioDisplay: Locator;
  readonly measureTime: Locator;

  readonly nextButton: Locator;
  readonly saveAndCloseButton: Locator;
  readonly cancelButton: Locator;

  constructor(page: Page) {
    super(page);

    this.testName = page.locator('#ab_name');
    this.ratioSlider = page.locator('#ab_rate_slider');
    this.ratioValue = page.locator('#ab_rate');
    this.ratioDisplay = page.locator('#ab_rate_num');
    this.measureTime = page.locator('#measure_time');

    this.nextButton = page.locator('#btn_next');
    this.saveAndCloseButton = page.locator('#btn_tempstore');
    this.cancelButton = page.locator('#btn_cancel');
  }

  async goto(gid: number): Promise<void> {
    await this.gotoAction('StartEditABTest', { gid });
  }

  /** The 判定基準 radio carrying `value`. */
  measureType(value: AbMeasureType): Locator {
    return this.page.locator(`input[name="measure_type"][value="${value}"]`);
  }

  /** Labels of the 判定基準 options, in the order the screen lists them. */
  async measureTypeLabels(): Promise<string[]> {
    return this.page.locator('input[name="measure_type"]').evaluateAll((inputs) =>
      inputs.map((input) => {
        const label = input.closest('label') ?? input.parentElement;
        return (label?.textContent ?? '').trim();
      }),
    );
  }
}
