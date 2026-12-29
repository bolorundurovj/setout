import { api, expect, test, uniqueName } from './fixtures';

test('Home shows totals, projects and latest expenses, and each alert opens its fix', async ({
  page,
  request,
}) => {
  const project = await api.createProject(request, uniqueName('Jacaranda Close'));
  const unbudgeted = await api.createProject(request, uniqueName('Palm Ridge'));
  const category = await api.createCategory(request, project.id, 'Structure and exterior');
  await api.createBudgetItem(request, category.id, 'Blocks', 100_000_00);
  await api.createExpense(request, project.id, {
    description: 'Roofing sheets',
    amount: 134_000_00,
    category_id: category.id,
  });
  const vendor = await api.createVendor(request);
  await api.createExpense(request, project.id, {
    description: 'Paid on site',
    amount: 47_500_00,
    vendor_id: vendor.id,
    cost_type: 'labour',
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Home' })).toBeVisible();

  const totals = page.getByRole('region', { name: 'Totals' });
  await expect(totals.getByText('Spent, All Projects')).toBeVisible();
  await expect(totals.getByText('Budgeted', { exact: true })).toBeVisible();
  await expect(totals.getByText('Deliveries Due')).toBeVisible();

  const projects = page.getByRole('region', { name: 'Projects' });
  await expect(projects.getByRole('link', { name: String(project['name']) })).toBeVisible();
  const unbudgetedRow = projects.locator('.project', { hasText: String(unbudgeted['name']) });
  await expect(unbudgetedRow.getByRole('link', { name: 'Set a Budget' })).toHaveAttribute(
    'href',
    `/projects/${unbudgeted.id}/budget`,
  );

  const latest = page.getByRole('region', { name: 'Latest Expenses' });
  await expect(latest.getByRole('link', { name: 'Paid on site' })).toBeVisible();
  await expect(latest.getByText(`${String(vendor['name'])} · Labour`)).toBeVisible();

  const attention = page.getByRole('region', { name: 'Needs Attention' });
  await expect(attention).toContainText(/is \d+% over/);
  await attention.getByRole('link', { name: /no category/ }).click();
  await expect(page).toHaveURL(/\/expenses\?uncategorised=1$/);
});

test('New Expense on Home asks for the project first', async ({ page, request }) => {
  await api.createProject(request);
  await page.goto('/');

  await page.locator('app-dashboard').getByRole('button', { name: 'New Expense' }).click();
  await expect(page.getByRole('dialog', { name: 'New Expense' })).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('Home swaps the header actions for the account and shows one project summary', async ({
    page,
    request,
  }) => {
    const project = await api.createProject(request);
    await api.createExpense(request, project.id, { description: 'Tiles', amount: 340_000_00 });
    await page.goto('/');

    const home = page.locator('app-dashboard');
    await expect(home.getByRole('link', { name: 'Settings' })).toBeVisible();
    await expect(home.getByRole('button', { name: 'New Project' })).toBeHidden();
    await expect(page.getByRole('region', { name: 'Project Summary' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Totals' })).toBeHidden();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
