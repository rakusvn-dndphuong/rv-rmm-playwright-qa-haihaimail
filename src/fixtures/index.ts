import { test as base, expect } from '@playwright/test';

import { RmmApiClient } from '@api/rmm-api-client';
import { Mailbox } from '@mail/pop3';
import { AppointmentSettingPage } from '@pages/appointment/appointment-setting.page';
import { GlobalNav } from '@components/global-nav';
import { CsvBulkWizardPage } from '@pages/customer/csv-bulk-wizard.page';
import { CsvExportWizardPage } from '@pages/customer/csv-export-wizard.page';
import { CustomerListPage } from '@pages/customer/customer-list.page';
import { InquiryFormDesignPage } from '@pages/form/inquiry-form-design.page';
import { InquiryFormDetailPage } from '@pages/form/inquiry-form-detail.page';
import { InquiryFormEditPage } from '@pages/form/inquiry-form-edit.page';
import { InquiryFormListPage } from '@pages/form/inquiry-form-list.page';
import { AbTestListPage } from '@pages/group/ab-test-list.page';
import { CustomerStatusListPage } from '@pages/group/customer-status-list.page';
import { AbTestWizardPage } from '@pages/group/ab-test-wizard.page';
import { BackNumberSettingPage } from '@pages/group/back-number-setting.page';
import { DeliveryListCopyPage } from '@pages/group/delivery-list-copy.page';
import { GroupCustomerListPage } from '@pages/group/group-customer-list.page';
import { GroupEditPage } from '@pages/group/group-edit.page';
import { GroupMailDetailPage } from '@pages/group/group-mail-detail.page';
import { GroupMailListPage } from '@pages/group/group-mail-list.page';
import { GroupMailWizardPage } from '@pages/group/group-mail-wizard.page';
import { KaraMailSettingPage } from '@pages/group/kara-mail-setting.page';
import { GroupListPage } from '@pages/group/group-list.page';
import { LoginPage } from '@pages/login.page';
import { PopupDetailPage } from '@pages/popup/popup-detail.page';
import { PopupEditPage } from '@pages/popup/popup-edit.page';
import { PopupListPage } from '@pages/popup/popup-list.page';
import { CsvReportListPage } from '@pages/report/csv-report-list.page';
import { StepMailPlanEditPage } from '@pages/stepmail/step-mail-plan-edit.page';
import { StepMailPlanListPage } from '@pages/stepmail/step-mail-plan-list.page';
import { BasicSettingPage } from '@pages/setting/basic-setting.page';
import { SettingTagPage } from '@pages/setting/setting-tag.page';
import { VisitTagListPage } from '@pages/setting/visit-tag-list.page';

import { type CustomerRecordTracker, createTracker, deleteTrackedRecords } from './customer-records';
import { type DeliveryGroupTracker, createGroupTracker, deleteTrackedGroups } from './delivery-groups';
import { type DraftTracker, createDraftTracker, deleteTrackedDrafts } from './group-mail-drafts';
import { type InquiryFormTracker, createFormTracker, deleteTrackedForms } from './inquiry-forms';
import { type PopupTracker, createPopupTracker, deleteTrackedPopups } from './popups';
import { type StepMailPlanTracker, createPlanTracker, deleteTrackedPlans } from './step-mail-plans';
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
  inquiryFormEdit: InquiryFormEditPage;
  inquiryFormDesign: InquiryFormDesignPage;
  /** Register forms a test creates; teardown deletes them, and their answers, even on failure. */
  inquiryForms: InquiryFormTracker;
  groupList: GroupListPage;
  groupEdit: GroupEditPage;
  groupCustomerList: GroupCustomerListPage;
  /** Register delivery groups a test creates; teardown deletes them even on failure. */
  deliveryGroups: DeliveryGroupTracker;
  backNumberSetting: BackNumberSettingPage;
  deliveryListCopy: DeliveryListCopyPage;
  groupMailWizard: GroupMailWizardPage;
  groupMailList: GroupMailListPage;
  groupMailDetail: GroupMailDetailPage;
  abTestList: AbTestListPage;
  karaMailSetting: KaraMailSettingPage;
  customerStatusList: CustomerStatusListPage;
  abTestWizard: AbTestWizardPage;
  csvReportList: CsvReportListPage;
  stepMailPlanList: StepMailPlanListPage;
  stepMailPlanEdit: StepMailPlanEditPage;
  /** Register step-mail plans a test creates; teardown deletes them even on failure. */
  stepMailPlans: StepMailPlanTracker;
  settingTag: SettingTagPage;
  visitTagList: VisitTagListPage;
  appointmentSetting: AppointmentSettingPage;
  popupList: PopupListPage;
  popupEdit: PopupEditPage;
  popupDetail: PopupDetailPage;
  /** Register popups a test creates; teardown deletes them, images and all. */
  popups: PopupTracker;
  /**
   * Register every address a test creates. Whatever is registered gets deleted in teardown,
   * which runs even when the test fails.
   */
  customerRecords: CustomerRecordTracker;
  /** Register drafts a test creates; teardown deletes them even when the test fails. */
  groupMailDrafts: DraftTracker;
  /**
   * API client authenticated with the tenant's existing token.
   *
   * The token is read from 基本設定 at runtime rather than kept in the repo — it is a secret, and
   * regenerating it would break whatever else is using it.
   */
  rmmApi: RmmApiClient;
  /**
   * Read-only POP3 reader for the shared test mailbox the app can deliver to. Never empties it.
   */
  mailbox: Mailbox;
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

  inquiryFormEdit: async ({ page }, use) => {
    await use(new InquiryFormEditPage(page));
  },

  inquiryFormDesign: async ({ page }, use) => {
    await use(new InquiryFormDesignPage(page));
  },

  inquiryForms: async ({ inquiryFormList, inquiryFormDetail }, use) => {
    const { tracker, tracked } = createFormTracker();
    await use(tracker);
    await deleteTrackedForms(inquiryFormList, inquiryFormDetail, tracked);
  },

  groupList: async ({ page }, use) => {
    await use(new GroupListPage(page));
  },

  groupEdit: async ({ page }, use) => {
    await use(new GroupEditPage(page));
  },

  groupCustomerList: async ({ page }, use) => {
    await use(new GroupCustomerListPage(page));
  },

  deliveryGroups: async ({ groupList }, use) => {
    const { tracker, tracked } = createGroupTracker();
    await use(tracker);
    await deleteTrackedGroups(groupList, tracked);
  },

  backNumberSetting: async ({ page }, use) => {
    await use(new BackNumberSettingPage(page));
  },

  deliveryListCopy: async ({ page }, use) => {
    await use(new DeliveryListCopyPage(page));
  },

  groupMailWizard: async ({ page }, use) => {
    await use(new GroupMailWizardPage(page));
  },

  groupMailList: async ({ page }, use) => {
    await use(new GroupMailListPage(page));
  },

  groupMailDetail: async ({ page }, use) => {
    await use(new GroupMailDetailPage(page));
  },

  abTestList: async ({ page }, use) => {
    await use(new AbTestListPage(page));
  },

  karaMailSetting: async ({ page }, use) => {
    await use(new KaraMailSettingPage(page));
  },

  customerStatusList: async ({ page }, use) => {
    await use(new CustomerStatusListPage(page));
  },

  abTestWizard: async ({ page }, use) => {
    await use(new AbTestWizardPage(page));
  },

  csvReportList: async ({ page }, use) => {
    await use(new CsvReportListPage(page));
  },

  stepMailPlanList: async ({ page }, use) => {
    await use(new StepMailPlanListPage(page));
  },

  stepMailPlanEdit: async ({ page }, use) => {
    await use(new StepMailPlanEditPage(page));
  },

  stepMailPlans: async ({ stepMailPlanList }, use) => {
    const { tracker, tracked } = createPlanTracker();
    await use(tracker);
    await deleteTrackedPlans(stepMailPlanList, tracked);
  },

  settingTag: async ({ page }, use) => {
    await use(new SettingTagPage(page));
  },

  visitTagList: async ({ page }, use) => {
    await use(new VisitTagListPage(page));
  },

  appointmentSetting: async ({ page }, use) => {
    await use(new AppointmentSettingPage(page));
  },

  popupList: async ({ page }, use) => {
    await use(new PopupListPage(page));
  },

  popupEdit: async ({ page }, use) => {
    await use(new PopupEditPage(page));
  },

  popupDetail: async ({ page }, use) => {
    await use(new PopupDetailPage(page));
  },

  popups: async ({ popupList, popupDetail }, use) => {
    const { tracker, tracked } = createPopupTracker();
    await use(tracker);
    await deleteTrackedPopups(popupList, popupDetail, tracked);
  },

  customerRecords: async ({ csvWizard }, use, testInfo) => {
    const { tracker, tracked } = createTracker();
    await use(tracker);
    await deleteTrackedRecords(csvWizard, tracked, testInfo);
  },

  groupMailDrafts: async ({ groupMailList }, use) => {
    const { tracker, tracked } = createDraftTracker();
    await use(tracker);
    await deleteTrackedDrafts(groupMailList, tracked);
  },

  rmmApi: async ({ playwright, basicSetting }, use) => {
    await basicSetting.goto();
    const token = (await basicSetting.apiToken.innerText()).trim();

    const context = await playwright.request.newContext({
      ignoreHTTPSErrors: true,
      extraHTTPHeaders: { 'X-HM-APITOKEN': token },
    });

    await use(new RmmApiClient(context));
    await context.dispose();
  },

  mailbox: async ({}, use) => {
    await use(new Mailbox());
  },

  dataNamespace: async ({ runId }, use, testInfo) => {
    await use(`e2e_w${testInfo.parallelIndex}_${runId}`);
  },
});

export { expect };
