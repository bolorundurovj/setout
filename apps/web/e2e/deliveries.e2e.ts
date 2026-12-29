import { api, expect, openProjectTab, test } from './fixtures';

test('an expense saved with Delivery Still to Come is on the Commitments tab with its attachments and Change History', async ({
  page,
  request,
}) => {
  const project = await api.createProject(request);
  await openProjectTab(page, project.id, 'Expenses');

  await page.locator('.project-head').getByRole('button', { name: 'New Expense' }).click();
  const form = page.getByRole('dialog', { name: 'New Expense' });
  await form.getByRole('textbox', { name: 'Description' }).fill('Roofing sheets');
  await form.getByRole('textbox', { name: 'Amount spent' }).fill('120000');
  await form.getByRole('button', { name: /More Details/ }).click();
  await form.getByRole('switch', { name: 'Delivery Still to Come' }).click();
  await form.getByRole('button', { name: 'Save Expense' }).click();
  await expect(form).toBeHidden();

  await page.getByRole('tab', { name: 'Commitments', exact: true }).click();
  await expect(page.locator('app-deliveries')).toContainText('Roofing sheets');
  await page.locator('app-deliveries').getByRole('button', { name: 'Edit Roofing sheets' }).click();

  const drawer = page.getByRole('dialog', { name: 'Edit Delivery' });
  await expect(drawer.locator('app-attachments')).toContainText('No attachments');
  await expect(drawer.locator('app-change-history')).toContainText('Created');
  await drawer.getByRole('button', { name: 'Close' }).click();

  await page.locator('app-deliveries').getByRole('button', { name: 'Mark Received' }).click();
  await expect(page.getByRole('region', { name: 'Received' })).toContainText('Roofing sheets');
});
