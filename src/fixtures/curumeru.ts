import path from 'node:path';

import { test as base, expect } from '@playwright/test';

import { CuruMailWizardPage, type Variant } from '@pages/curumeru/mail-wizard.page';
import { CuruDecomeImagePage } from '@pages/curumeru/decome-image.page';
import { CuruCustPropertyPage, type ItemType } from '@pages/curumeru/cust-property.page';
import { CuruMailListPage } from '@pages/curumeru/mail-list.page';
import { CuruTemplatePage, E2E_PREFIX } from '@pages/curumeru/template.page';

import type { TestOptions } from './options';

type CuruFixtures = {
  /**
   * Builds the mail wizard for one mail type. Whatever the test switches on the account (the HTML
   * editor default) is put back in teardown, which runs even when the test fails.
   */
  mailWizardFor: (variant: Variant) => CuruMailWizardPage;
  /**
   * Creates a 絵文字 (2) or デコメ (3) template named e2e_… and returns its name. Whatever it creates is
   * deleted in teardown, which runs even when the test fails.
   */
  mobileTemplateFor: (mailType: 2 | 3) => Promise<string>;
  /**
   * Uploads an image named e2e_… to デコメール画像 (本部専用) and returns its name: 1×1 by default, or 20×20
   * for `'emoji'`, which the app registers as a デコメ絵文字. Deleted in teardown, which runs even when the
   * test fails.
   */
  decomeImage: (kind?: 'image' | 'emoji') => Promise<string>;
  /**
   * Registers the subject of a mail the test books for later (予約配信). It is deleted from 配信メール一覧 in
   * teardown, which runs even when the test fails.
   */
  scheduledMail: (subject: string) => void;
  /**
   * Adds reader items named e2e_… to 読者データベース項目設定 and returns their IDs by name (the ID is the
   * number in the item's 差し込みコード). Every e2e_ item is deleted again in teardown, which runs even
   * when the test fails — and before the test, in case an earlier run was killed.
   */
  readerItems: (specs: { name: string; type: ItemType; options?: string[] }[]) => Promise<Record<string, number>>;
};

/**
 * クルメル fixtures. Kept apart from `@fixtures/index` so a クルメル spec cannot pick up a 配配メール
 * page object by accident — the two products share a codebase but not screens, locators or tenants.
 */
export const test = base.extend<TestOptions & CuruFixtures>({
  runId: ['local', { option: true }],

  mailWizardFor: async ({ page }, use) => {
    const created: CuruMailWizardPage[] = [];
    await use((variant) => {
      const wizard = new CuruMailWizardPage(page, variant);
      created.push(wizard);
      return wizard;
    });
    for (const wizard of created) {
      await wizard.restoreHtmlEditorIfSwitched();
    }
  },

  mobileTemplateFor: async ({ page }, use) => {
    const templates = new CuruTemplatePage(page);
    const created: string[] = [];
    await use(async (mailType) => {
      const name = `${E2E_PREFIX}tpl_${mailType}_${Date.now()}`;
      created.push(name);
      await templates.createMobile({ name, subject: 'e2e template subject', body: 'e2e template body', mailType });
      return name;
    });
    for (const name of created) {
      await templates.deleteNamed(name);
    }
  },

  decomeImage: async ({ page }, use) => {
    const images = new CuruDecomeImagePage(page);
    const created: string[] = [];
    await use(async (kind = 'image') => {
      const name = `${E2E_PREFIX}${kind === 'emoji' ? 'demoji' : 'img'}_${Date.now()}`;
      created.push(name);
      const file = kind === 'emoji' ? 'e2e_emoji20.gif' : 'e2e_pixel.gif';
      await images.upload(path.resolve(`tests/curumeru/assets/${file}`), name);
      return name;
    });
    for (const name of created) {
      await images.deleteNamed(name);
    }
  },

  scheduledMail: async ({ page }, use) => {
    const booked: string[] = [];
    await use((subject) => {
      booked.push(subject);
    });
    const list = new CuruMailListPage(page);
    for (const subject of booked) {
      await list.deleteBySubject(subject);
    }
  },

  readerItems: async ({ page }, use) => {
    const items = new CuruCustPropertyPage(page);
    // A run that was killed may have left items behind: they would clash by name and clutter the code list.
    await items.deleteByNames(await items.e2eItemNames());
    await use(async (specs) => {
      const ids: Record<string, number> = {};
      for (const spec of specs) {
        await items.create(spec);
        const id = await items.idByName(spec.name);
        if (id === null) {
          throw new Error(`The item ${spec.name} was not created.`);
        }
        ids[spec.name] = id;
      }
      return ids;
    });
    await items.deleteByNames(await items.e2eItemNames());
  },
});

export { expect };
