import { api, expect, test, uniqueName } from './fixtures';

const TABS = ['Overview', 'Expenses', 'Budget', 'Commitments', 'Activity', 'Settings'];

test('New Project creates a project and every tab renders without console errors', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });
  page.on('pageerror', (error) => errors.push(error.message));
  const name = uniqueName('Jacaranda Close');

  await page.goto('/projects');
  await page.getByRole('button', { name: 'New Project' }).click();
  await page.getByLabel('Project Name').fill(name);
  await page.getByRole('button', { name: 'Create Project' }).click();

  const card = page.locator('article.project-card', { hasText: name });
  await expect(card).toContainText('No budget yet');
  await card.getByRole('link', { name: new RegExp(name) }).click();
  await expect(page).toHaveURL(/\/projects\/[^/]+/);

  for (const tab of TABS) {
    await page.getByRole('tab', { name: tab, exact: true }).click();
    await expect(page.getByRole('tab', { name: tab, exact: true })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await page.waitForLoadState('networkidle');
  }
  expect(errors).toEqual([]);
});

test('switching project IDs refreshes the current tab', async ({ page, request }) => {
  const first = await api.createProject(request);
  const second = await api.createProject(request);
  const firstCategory = uniqueName('First budget');
  const secondCategory = uniqueName('Second budget');
  await api.createCategory(request, first.id, firstCategory);
  await api.createCategory(request, second.id, secondCategory);
  await page.goto(`/projects/${first.id}/budget`);
  await expect(page.getByText(firstCategory, { exact: true }).first()).toBeVisible();
  await page.evaluate((url) => {
    history.pushState({}, '', url);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, `/projects/${second.id}/budget`);
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText(
    String(second['name']),
  );
  await expect(page.getByText(secondCategory, { exact: true }).first()).toBeVisible();
  await expect(page.getByText(firstCategory, { exact: true })).toHaveCount(0);
});

test('status chips filter the list and Settings closes, archives and restores a project', async ({
  page,
  request,
}) => {
  const project = await api.createProject(request, uniqueName('Palm Ridge'));
  const name = String(project['name']);

  await page.goto('/projects?status=on_hold');
  await expect(page.getByRole('button', { name: /^On Hold/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('article.project-card', { hasText: name })).toHaveCount(0);
  await page.getByRole('button', { name: /^Active/ }).click();
  await expect(page).toHaveURL(/status=active/);
  await expect(page.locator('article.project-card', { hasText: name })).toBeVisible();

  await page.goto(`/projects/${project.id}/settings`);
  await expect(page.getByRole('button', { name: 'Archive', exact: true })).toBeDisabled();
  await page.getByRole('combobox', { name: 'Status' }).selectOption('closed');
  await expect(page.getByText('Status set to Closed.')).toBeVisible();
  await page.getByRole('button', { name: 'Archive', exact: true }).click();
  await expect(page.getByText('This project is archived')).toBeVisible();
  await page.getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(page.getByText('This project is archived')).toBeHidden();
});
