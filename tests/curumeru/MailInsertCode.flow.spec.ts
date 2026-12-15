import { expect, test } from '@fixtures/curumeru';
import { registeredReaderAddress, waitForMails } from '@mail/imap';
import { CuruCustomerPage, type ItemValue } from '@pages/curumeru/customer.page';
import { type ItemType } from '@pages/curumeru/cust-property.page';
import { type Variant, VARIANT_LABEL } from '@pages/curumeru/mail-wizard.page';

/**
 * クルメル v4.4 全機能テスト仕様書 — tab `1. メール配信_DB`, "Email was inserted code": R175–R193, one row
 * per reader-item type (テキストボックス … 日付). Expected: the 差し込みコード of that item is replaced by
 * the value the reader has for it.
 *
 * The tenant has only 8 standard items, so the test ADDS one item of each type, named e2e_…, gives
 * reader 1 (reader01) a value for each, sends ONE real mail (本番配信, to every reader) whose body holds all
 * the codes, reads reader01's copy over IMAP, and removes the items again (the `readerItems` fixture;
 * their values go with them). Only reader 1's e2e_ values are touched; the rest of that record is saved as it was.
 * テキスト and HTML are covered; 絵文字/デコメ reach mobile-carrier addresses only and the tenant has none.
 */
const VARIANTS = ['text', 'html'] as const satisfies readonly Variant[];

interface ItemCase {
  row: number;
  name: string;
  type: ItemType;
  options?: string[];
  value: ItemValue;
  /** What the reader should see in place of the code. */
  shown: RegExp;
}

const CHOICES = ['e2e_opt_a', 'e2e_opt_b'];
const CASES: ItemCase[] = [
  { row: 175, name: 'e2e_prop_text', type: 'text', value: { kind: 'text', value: 'e2e_text_value' }, shown: /^e2e_text_value$/ },
  { row: 177, name: 'e2e_prop_area', type: 'textarea', value: { kind: 'text', value: 'e2e_area_value' }, shown: /^e2e_area_value$/ },
  { row: 179, name: 'e2e_prop_sel', type: 'select', options: CHOICES, value: { kind: 'select', value: 'e2e_opt_a' }, shown: /^e2e_opt_a$/ },
  { row: 181, name: 'e2e_prop_multi', type: 'multiSelect', options: CHOICES, value: { kind: 'multiSelect', values: CHOICES }, shown: /^e2e_opt_a e2e_opt_b$/ },
  { row: 183, name: 'e2e_prop_radio', type: 'radio', options: CHOICES, value: { kind: 'radio', value: 'e2e_opt_b' }, shown: /^e2e_opt_b$/ },
  { row: 185, name: 'e2e_prop_check', type: 'checkbox', options: CHOICES, value: { kind: 'checkbox', values: CHOICES }, shown: /^e2e_opt_a e2e_opt_b$/ },
  { row: 187, name: 'e2e_prop_int', type: 'integer', value: { kind: 'text', value: '12345' }, shown: /^12345$/ },
  { row: 189, name: 'e2e_prop_dec', type: 'decimal', value: { kind: 'text', value: '3.1' }, shown: /^3\.1$/ },
  { row: 191, name: 'e2e_prop_date', type: 'date', value: { kind: 'date', year: 2026, month: 11, day: 27 }, shown: /^2026\/11\/27$/ },
  // R193: half-width kana in the reader's data reach the mail as full-width kana.
  { row: 193, name: 'e2e_prop_kana', type: 'text', value: { kind: 'text', value: 'ｱｲｳｴｵ' }, shown: /^アイウエオ$/ },
];

for (const variant of VARIANTS) {
  test(`R173/R175–R193 ${VARIANT_LABEL[variant]}: each reader item type is inserted as the reader's data`, async ({ page, readerItems, mailWizardFor }) => {
    // Nine items are added and removed, and a real send is awaited: well over the default minute.
    test.setTimeout(5 * 60_000);
    const ids = await readerItems(CASES.map(({ name, type, options }) => ({ name, type, options })));
    const values: Record<number, ItemValue> = {};
    for (const item of CASES) {
      values[ids[item.name] as number] = item.value;
    }
    await new CuruCustomerPage(page).setItems(1, values);

    const unique = `e2e-code-${variant}-${Date.now()}`;
    // R173: the first code of the panel (##__prop_0__##, メールアドレス) is the reader's address.
    const body = [...CASES.map((item) => `${item.name}=##__prop_${ids[item.name]}__##`), 'e2e_std_mail=##__prop_0__##'].join('\n');
    const wizard = mailWizardFor(variant);
    await wizard.start();
    await wizard.fillMail({ subject: unique, body });
    const total = await wizard.tenantRecordTotal();
    await wizard.next();
    await wizard.next();
    await wizard.allStoresRadio.check();
    await wizard.next();
    await wizard.next();
    await expect(wizard.step4Marker).toBeVisible();
    expect(await wizard.sendNow()).toContain('メールの配信を開始しました');

    const mails = await waitForMails(unique, total, 90_000);
    const mine = mails.find((mail) => mail.to.toLowerCase().includes(registeredReaderAddress().toLowerCase()));
    expect(mine, 'the copy addressed to the reader whose items were filled in').toBeDefined();
    const text = mine?.text ?? '';

    await test.step('R173 メールアドレス: the code is replaced by the reader address', () => {
      const line = /e2e_std_mail=(.*)/.exec(text)?.[1]?.trim() ?? '';
      expect(text).not.toContain('##__prop_0__##');
      expect(line.toLowerCase()).toBe(registeredReaderAddress().toLowerCase());
    });

    for (const item of CASES) {
      await test.step(`R${item.row} ${item.name}: the code is replaced by the reader's value`, () => {
        const line = new RegExp(`${item.name}=(.*)`).exec(text)?.[1]?.trim() ?? '';
        expect(text).not.toContain(`##__prop_${ids[item.name]}__##`);
        expect(line).toMatch(item.shown);
      });
    }
  });
}
