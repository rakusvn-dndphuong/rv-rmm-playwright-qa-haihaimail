import { CUSTOMER_FIELD, buildCustomers, toCsvRows } from '@data/factories/customer.factory';
import { expect, test } from '@fixtures/index';
import { DELIVERY_STATUS } from '@pages/group/group-customer-list.page';
import { writeCsvFile } from '@utils/csv';

const RECORD_COUNT = 2;

/**
 * Manual module 5 — 配信状態, the part that can be done without receiving a mail.
 *
 * The module's own version drives 重要機能テストグループ１ and 重要機能テストプラン１/２, which the
 * rest of the manual suite depends on. This one builds its own group, puts its own addresses in
 * it, and deletes both afterwards, so the shared lists are never touched.
 *
 * 配信状態 belongs to the membership rather than to the customer record — the same address can be
 * 配信可能 in one group and 配信停止 in another. Everything below follows from that.
 *
 * Not here, deliberately: 配信状態の自動同期 (item 1). Turning it on propagates 配信停止 across every
 * group and step-mail plan in the tenant, retroactively, and turning it back off does not undo the
 * propagation — the sheet's own rows 244-249 show exactly that happening. It would destroy the
 * out-of-sync state the manual module needs, with no way back. Items 2 and 3 cancel from a form
 * and from a kara mail, both of which need an inbound mail.
 */
test.describe('delivery status', () => {
  test('records move between 配信可能 and 配信停止 inside their own group', async ({
    groupEdit,
    groupList,
    groupCustomerList,
    csvWizard,
    deliveryGroups,
    customerRecords,
    dataNamespace,
  }, testInfo) => {
    test.slow();

    const groupName = `${dataNamespace}_group5`;
    const customers = buildCustomers(dataNamespace, RECORD_COUNT);
    customers.forEach((customer) => customerRecords.track(customer.email));

    await groupEdit.gotoCreate();
    await groupEdit.create(groupName);

    await groupList.goto();
    const gid = await groupList.groupId(groupName);
    deliveryGroups.track(gid);

    const csvPath = writeCsvFile(
      testInfo.outputPath('delivery-status.csv'),
      [CUSTOMER_FIELD.mailAddress],
      toCsvRows(customers),
    );

    await csvWizard.gotoGroupImport(gid);
    await csvWizard.uploadFile(csvPath);
    await csvWizard.mapColumn(0, CUSTOMER_FIELD.mailAddress);
    await csvWizard.skipHeaderCheckbox.check();
    await csvWizard.confirmColumnMapping();
    await csvWizard.submitRegister();

    // The import is queued, the same way the customer-database one is.
    await expect
      .poll(async () => (await groupList.recordCounts(groupName)).total, {
        timeout: 120_000,
        intervals: [2_000, 3_000, 5_000],
      })
      .toBe(RECORD_COUNT);

    // A freshly imported record is deliverable.
    expect(await groupList.recordCounts(groupName)).toEqual({
      deliverable: RECORD_COUNT,
      stopped: 0,
      banned: 0,
      total: RECORD_COUNT,
    });

    await groupCustomerList.goto(gid);
    await groupCustomerList.changeAllTo('stopped');

    expect(await groupList.recordCounts(groupName)).toMatchObject({ deliverable: 0, stopped: RECORD_COUNT });

    // The counters and the rows have to agree — a counter moving while the rows still read
    // 配信可能 would mean the two are computed from different places.
    await groupCustomerList.goto(gid);
    for (const customer of customers) {
      await expect(groupCustomerList.rowByEmail(customer.email)).toContainText(DELIVERY_STATUS.stopped.label);
    }

    // And back, which is manual item 6.
    await groupCustomerList.goto(gid);
    await groupCustomerList.changeAllTo('deliverable');

    expect(await groupList.recordCounts(groupName)).toMatchObject({ deliverable: RECORD_COUNT, stopped: 0 });
  });
});
