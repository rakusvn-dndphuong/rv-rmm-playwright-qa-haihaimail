import { test as base } from '@playwright/test';

export type Account = { label: string; baseURL: string; id: string; pw: string };

const need = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`Thiếu biến ${k} trong .env (xem .env.example)`);
  return v;
};

export const test = base.extend<{ account: Account }>({
  account: async ({}, use, info) => {
    const key = info.project.metadata.account as 'DB' | 'DBLESS';
    await use({
      label: info.project.name,
      baseURL: need('CURU_HOST') + need(`CURU_${key}_PATH`),
      id: need(`CURU_${key}_ID`),
      pw: need(`CURU_${key}_PW`),
    });
  },
});
export { expect } from '@playwright/test';
