import { expect, test } from '@fixtures/index';

/**
 * Manual module 8 — MA, the basic data a visit measurement needs before anything can be measured.
 *
 * A 来訪タグ is what MA counts web visits against, and the tenant allows fifteen. This spec
 * registers one, checks it lands with 来訪回数 at zero, and removes it.
 *
 * Counting an actual visit is not here. It would need the tag installed on a page a visitor loads
 * — reachable now that `src/utils/local-page-host.ts` exists — but 来訪回数 is one of this app's
 * batched counters, like リアクション数 and フォーム表示回数, so a spec that clicked and waited
 * would prove nothing inside a run's lifetime.
 */
test.describe('visit tag lifecycle', () => {
  test('a visit tag is registered with no visits, and removed again', async ({ visitTagList, dataNamespace }) => {
    test.slow();

    const tagName = `${dataNamespace}_visit`;

    await visitTagList.createTag(tagName);

    const tagId = await visitTagList.tagId(tagName);
    expect(await visitTagList.visitCount(tagName)).toBe(0);

    await visitTagList.deleteTag(tagId);

    // Both halves matter: ours is gone, and the list still renders the tenant's own tag. Without
    // the second, an empty read would satisfy the first.
    const remaining = await visitTagList.tagNames();
    expect(remaining).not.toContain(tagName);
    expect(remaining.length).toBeGreaterThan(0);
  });
});
