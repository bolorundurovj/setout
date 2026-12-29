import { api, expect, openProjectTab, test } from './fixtures';

test('adding a category and a budget item updates the Total Budget', async ({ page, request }) => {
  const project = await api.createProject(request);
  await openProjectTab(page, project.id, 'Budget');

  await page
    .getByRole('combobox', { name: 'Choose a preset or type a category name' })
    .fill('Foundation');
  await page.getByRole('button', { name: 'Add Category' }).click();
  await page.getByRole('button', { name: 'Foundation', exact: true }).click();

  await page.getByLabel('Budget item description').fill('Blocks');
  await page.getByLabel('Budgeted amount for this item').fill('50000');
  await page.getByRole('button', { name: 'Add Item' }).click();

  await expect(page.locator('tr.item').filter({ hasText: 'Blocks' })).toBeVisible();
  await expect(page.locator('.total-figure')).toContainText('50,000');
});

test('editing one of two budget items updates only its amount', async ({ page, request }) => {
  const project = await api.createProject(request);
  await openProjectTab(page, project.id, 'Budget');
  await page
    .getByRole('combobox', { name: 'Choose a preset or type a category name' })
    .fill('Materials');
  await page.getByRole('button', { name: 'Add Category' }).click();
  await page.getByRole('button', { name: 'Materials', exact: true }).click();
  for (const name of ['Blocks', 'Sand']) {
    await page.getByLabel('Budget item description').fill(name);
    await page.getByLabel('Budgeted amount for this item').fill('100');
    await page.getByRole('button', { name: 'Add Item' }).click();
    await expect(page.locator('tr.item').filter({ hasText: name })).toBeVisible();
  }
  const blocks = page.locator('tr.item').filter({ hasText: 'Blocks' });
  await blocks.getByRole('button', { name: 'Edit Blocks' }).click();
  await blocks.getByLabel('Budgeted amount').fill('250');
  await blocks.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(blocks).toContainText('250');
  await expect(page.locator('tr.item').filter({ hasText: 'Sand' })).toContainText('100');
  await expect(page.locator('.total-figure')).toContainText('350');
});

test('archiving a budget item can be undone from the toast', async ({ page, request }) => {
  const project = await api.createProject(request);
  const category = await api.createCategory(request, project.id, 'Roofing');
  await api.createBudgetItem(request, category.id, 'Roofing sheets', 120_000_00);
  await openProjectTab(page, project.id, 'Budget');

  await page.getByRole('button', { name: 'Roofing', exact: true }).click();
  await page.getByRole('button', { name: 'Archive Roofing sheets' }).click();
  await expect(page.locator('tr.item').filter({ hasText: 'Roofing sheets' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('tr.item').filter({ hasText: 'Roofing sheets' })).toBeVisible();
});
