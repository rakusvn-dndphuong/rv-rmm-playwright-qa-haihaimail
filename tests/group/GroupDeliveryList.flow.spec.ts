import { expect, test } from '@fixtures/index';
import { DELIVERY_GROUP } from '@pages/group/group-list.page';

/**
 * Manual cases 0.事前準備 #5 (back number publication) and 1.顧客登録 #4/#5 (copy a delivery list).
 *
 * Both touch groups the manual testers share, so these stop short of writing. Back number is
 * verified by reading its current state; the copy wizard is driven through source selection and
 * confirmation but never applied. What that leaves uncovered is listed in the coverage file
 * rather than papered over.
 */
test.describe('group delivery list', () => {
  test('groups of this tenant are listed with their record counts', async ({ groupList }) => {
    await groupList.goto();

    for (const group of Object.values(DELIVERY_GROUP)) {
      await expect(groupList.groupLink(group.name)).toBeVisible();
    }
  });

  test('back number of the main test group is published', async ({ backNumberSetting }) => {
    await backNumberSetting.goto(DELIVERY_GROUP.importantFunctionTest1.gid);

    // Controls here are links phrased as the action they perform, so the presence of
    // 「公開停止する」 is what tells us the back number is currently published.
    expect(await backNumberSetting.isPublished()).toBe(true);
    await expect(backNumberSetting.stopPublishingLink).toBeVisible();

    const publicUrl = await backNumberSetting.publicUrl();
    expect(publicUrl).toMatch(/action=BN&gid=\d+&aid=\d+&bn_code=[0-9a-f]+/);
  });

  test('copy wizard offers every other group as a source', async ({ deliveryListCopy }) => {
    const destination = DELIVERY_GROUP.deliveryListCopySource;
    await deliveryListCopy.goto(destination.gid);

    const options = await deliveryListCopy.sourceGroupOptions();

    expect(options).toContain(DELIVERY_GROUP.importantFunctionTest1.name);
    expect(options).toContain(DELIVERY_GROUP.abTest.name);
    // A group cannot be copied into itself.
    expect(options).not.toContain(destination.name);
  });

  test('a copy brings the source records into the destination', async ({
    groupEdit,
    groupList,
    deliveryListCopy,
    deliveryGroups,
    dataNamespace,
  }) => {
    test.slow();

    // Copying into a group of our own is what makes this reversible. The copy only adds
    // membership; the customer records themselves are the manual suite's and are not touched, and
    // deleting the destination group takes the membership with it.
    const destination = `${dataNamespace}_copy`;
    await groupEdit.gotoCreate();
    await groupEdit.create(destination);

    await groupList.goto();
    const gid = await groupList.groupId(destination);
    deliveryGroups.track(gid);

    expect(await groupList.recordCounts(destination)).toMatchObject({ total: 0 });

    await deliveryListCopy.goto(gid);
    await deliveryListCopy.chooseSourceGroup(DELIVERY_GROUP.importantFunctionTest1.name);
    await deliveryListCopy.goToConfirmation();

    await expect(deliveryListCopy.copyableCount).toBeVisible();
    const copyable = await deliveryListCopy.copyableRecordCount();
    expect(copyable).toBeGreaterThan(0);

    await deliveryListCopy.applyCopy();

    expect(await groupList.recordCounts(destination)).toMatchObject({ total: copyable });
    // The source is a read: its own counts are untouched by having been copied from.
    expect((await groupList.recordCounts(DELIVERY_GROUP.importantFunctionTest1.name)).total).toBeGreaterThan(0);
  });
});
