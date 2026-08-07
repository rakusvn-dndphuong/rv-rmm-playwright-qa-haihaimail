import { test as base, expect } from '@playwright/test';

import { GlobalNav } from '@components/global-nav';
import { CsvBulkWizardPage } from '@pages/customer/csv-bulk-wizard.page';
import { CsvExportWizardPage } from '@pages/customer/csv-export-wizard.page';
import { CustomerListPage } from '@pages/customer/customer-list.page';
import { InquiryFormDetailPage } from '@pages/form/inquiry-form-detail.page';
import { InquiryFormListPage } from '@pages/form/inquiry-form-list.page';
import { BackNumberSettingPage } from '@pages/group/back-number-setting.page';
import { DeliveryListCopyPage } from '@pages/group/delivery-list-copy.page';
import { GroupListPage } from '@pages/group/group-list.page';
import { LoginPage } from '@pages/login.page';
import { BasicSettingPage } from '@pages/setting/basic-setting.page';

import { type CustomerRecordTracker, createTracker, deleteTrackedRecords } from './customer-records';
import type { TestOptions } from './options';

type PageFixtures = {
  loginPage: LoginPage;
  globalNav: GlobalNav;
  customerList: CustomerListPage;
  csvWizard: CsvBulkWizardPage;
  csvExport: CsvExportWizardPage;
  basicSetting: BasicSettingPage;
  inquiryFormList: InquiryFormListPage;
  inquiryFormDetail: InquiryFormDetailPage;
  groupList: GroupListPage;
  backNumberSetting: BackNumberSettingPage;
  deliveryListCopy: DeliveryListCopyPage;
  /**
   * Register every address a test creates. Whatever is registered gets deleted in teardown,
   * which runs even when the test fails.
   */
  customerRecords: CustomerRecordTracker;
  /**
   * Prefix for every piece of data this test creates.
   *
   * The suite shares a single `TTAccount02` account, so we cannot hand each worker its own
   * login the way the Playwright docs recommend. Namespacing makes up for it: a worker only
   * ever touches rows carrying its own prefix, which keeps parallel runs from colliding.
   */
  dataNamespace: string;
};

export const test = base.extend<TestOptions & PageFixtures>({
  runId: ['local', { option: true }],

  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },

  globalNav: async ({ page }, use) => {
    await use(new GlobalNav(page));
  },

  customerList: async ({ page }, use) => {
    await use(new CustomerListPage(page));
  },

  csvWizard: async ({ page }, use) => {
    await use(new CsvBulkWizardPage(page));
  },

  csvExport: async ({ page }, use) => {
    await use(new CsvExportWizardPage(page));
  },

  basicSetting: async ({ page }, use) => {
    await use(new BasicSettingPage(page));
  },

  inquiryFormList: async ({ page }, use) => {
    await use(new InquiryFormListPage(page));
  },

  inquiryFormDetail: async ({ page }, use) => {
    await use(new InquiryFormDetailPage(page));
  },

  groupList: async ({ page }, use) => {
    await use(new GroupListPage(page));
  },

  backNumberSetting: async ({ page }, use) => {
    await use(new BackNumberSettingPage(page));
  },

  deliveryListCopy: async ({ page }, use) => {
    await use(new DeliveryListCopyPage(page));
  },

  customerRecords: async ({ csvWizard }, use, testInfo) => {
    const { tracker, tracked } = createTracker();
    await use(tracker);
    await deleteTrackedRecords(csvWizard, tracked, testInfo);
  },

  dataNamespace: async ({ runId }, use, testInfo) => {
    await use(`e2e_w${testInfo.parallelIndex}_${runId}`);
  },
});

export { expect };
