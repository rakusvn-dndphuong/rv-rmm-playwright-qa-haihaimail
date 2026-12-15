/** Database field labels of the tenant, read from the import mapping dropdown. */
export const CUSTOMER_FIELD = {
  mailAddress: 'メールアドレス',
} as const;

export type CustomerRow = {
  email: string;
};

/**
 * Builds customer rows scoped to one worker and one run.
 *
 * Addresses are derived from the namespace rather than randomised, so a failed run leaves
 * traceable rows behind instead of anonymous junk, and a rerun produces a different set.
 *
 * Note the manual suite's fixed addresses (rakusdev@gmail.com, test@test.rakus.co.jp,
 * dummy1/2@rakus.co.jp) are deliberately not used here — those carry meaning for delivery
 * tests and must not be swept up by import/delete cases.
 */
export function buildCustomers(namespace: string, count: number): CustomerRow[] {
  return Array.from({ length: count }, (_, index) => ({
    email: `${namespace}_${String(index + 1).padStart(2, '0')}@example.com`,
  }));
}

export function toCsvRows(customers: CustomerRow[]): string[][] {
  return customers.map((customer) => [customer.email]);
}
