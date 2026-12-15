import { Page, expect } from '@playwright/test';
import { Account } from '../fixtures/account';

// Selector đã dò trên curuvmrv36 v4.5.2
export async function login(page: Page, acc: Account) {
  await page.goto(acc.baseURL + 'index.php');
  await page.locator('#loginid').fill(acc.id);
  await page.locator('#password').fill(acc.pw);
  await page.locator('input[name=login]').click();

  const ok = page.getByRole('link', { name: '各種設定', exact: true });
  const ng = page.getByText('ログインIDかパスワードが間違っています。');
  await expect(ok.or(ng)).toBeVisible({ timeout: 30_000 });
  if (await ng.isVisible()) {
    throw new Error(`Đăng nhập thất bại (${acc.label}, ID=${acc.id}): ログインIDかパスワードが間違っています。 → kiểm tra .env`);
  }
}
