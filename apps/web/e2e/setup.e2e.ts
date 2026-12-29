import { ADMIN, SESSION_FILE, expect, test } from './fixtures';

test('first-run setup creates the account and signs in', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/setup$/);

  await page.getByLabel('Account Name').fill(ADMIN.name);
  await page.getByLabel('Passphrase', { exact: true }).fill(ADMIN.passphrase);
  await page.getByLabel('Confirm Passphrase').fill(ADMIN.passphrase);
  await page.getByRole('button', { name: 'Create Account' }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.context().storageState({ path: SESSION_FILE });
});
