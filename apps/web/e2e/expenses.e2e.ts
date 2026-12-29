import { api, expect, openProjectTab, test } from './fixtures';

test('New Expense saves, the drawer closes from Close, and Edit saves a new amount', async ({
  page,
  request,
}) => {
  const project = await api.createProject(request);
  await api.createCategory(request, project.id, 'Foundation');
  await openProjectTab(page, project.id, 'Expenses');

  await page.locator('.project-head').getByRole('button', { name: 'New Expense' }).click();
  const form = page.getByRole('dialog', { name: 'New Expense' });
  await expect(form.getByRole('textbox', { name: 'Amount spent' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(form.locator(':focus')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(form).toBeHidden();
  const newExpense = page.locator('.project-head').getByRole('button', { name: 'New Expense' });
  await expect(newExpense).toBeFocused();
  await newExpense.click();
  await form.getByRole('textbox', { name: 'Description' }).fill('17 bags of cement');
  await form.getByRole('textbox', { name: 'Amount spent' }).fill('76500');
  await form
    .getByRole('group', { name: 'Category' })
    .getByRole('button', { name: 'Foundation' })
    .click();
  await form.getByRole('button', { name: 'Save Expense' }).click();

  await expect(page.getByRole('status').filter({ hasText: 'Expense Saved' })).toBeVisible();
  await expect(page.locator('app-expenses .saved')).toContainText('17 bags of cement');
  await expect(page.locator('app-expenses tr.fresh')).toContainText('17 bags of cement');

  const edit = page.getByRole('button', { name: 'Edit 17 bags of cement' });
  await expect(edit).toBeVisible();

  await edit.click();
  const drawer = page.getByRole('dialog', { name: 'Edit Expense' });
  await expect(drawer).toBeVisible();
  await drawer.getByRole('button', { name: 'Close' }).click();
  await expect(drawer).toBeHidden();

  await edit.click();
  await drawer.getByRole('textbox', { name: 'Amount spent' }).fill('80000');
  await drawer.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.locator('app-expenses')).toContainText('80,000');
});

test('Archive needs no confirmation and Undo in the toast restores the expense', async ({
  page,
  request,
}) => {
  const project = await api.createProject(request);
  await api.createExpense(request, project.id, { description: 'Sand', amount: 48_000_00 });
  await openProjectTab(page, project.id, 'Expenses');

  await page.getByRole('button', { name: 'Actions for Sand' }).click();
  await page.getByRole('button', { name: 'Archive', exact: true }).click();
  const toast = page.getByRole('status').filter({ hasText: 'Expense Archived' });
  await expect(toast).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit Sand' })).toBeHidden();

  await toast.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: 'Edit Sand' })).toBeVisible();
});

test('New Expense outside a project picks the project in the form', async ({ page, request }) => {
  const project = await api.createProject(request);
  await page.goto('/');

  await page.keyboard.press('n');
  const form = page.getByRole('dialog', { name: 'New Expense' });
  await form.getByLabel('Project').selectOption(project.id);
  await form.getByRole('textbox', { name: 'Amount spent' }).fill('2500');
  await form.getByRole('textbox', { name: 'Description' }).fill('Nails');
  await form.getByRole('button', { name: 'Save Expense' }).click();

  await expect(form).toBeHidden();
  await expect(page.getByRole('status').filter({ hasText: 'Expense Saved' })).toBeVisible();
});
