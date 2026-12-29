import { api, expect, test, uniqueName } from './fixtures';

test('global search finds lands, vendors, and expenses and navigates to each', async ({
  page,
  request,
}) => {
  const token = uniqueName('FindMe');
  const project = await api.createProject(request, `${token} Project`);
  const land = await api.createLand(request, `${token} Plot`);
  const vendor = await api.createVendor(request, `${token} Vendor`);
  await api.createExpense(request, project.id, {
    description: `${token} Cement`,
    amount: 12_500_00,
    vendor_id: vendor.id,
  });

  // Quick open links to the full results page.
  await page.goto('/');
  await page.keyboard.press('/');
  const quickOpen = page.getByRole('dialog', { name: 'Quick Open' });
  await quickOpen.getByLabel('Search Setout').fill(token);
  await quickOpen.getByRole('option', { name: /^See All Results/ }).click();

  await expect(page).toHaveURL(/\/search\?q=/);
  const results = page.getByRole('main');
  const hit = (name: string) => results.getByRole('link', { name: new RegExp(`^${name}`) });
  await expect(results.getByRole('heading', { name: /^Land/ })).toBeVisible();
  await expect(hit(`${token} Plot`)).toBeVisible();
  await expect(hit(`${token} Vendor`)).toBeVisible();
  await expect(hit(`${token} Cement`)).toBeVisible();

  // Filtering by kind leaves only that group.
  await results.getByRole('button', { name: /^Vendors/ }).click();
  await expect(hit(`${token} Plot`)).toHaveCount(0);
  await expect(hit(`${token} Vendor`)).toBeVisible();
  await results.getByRole('button', { name: /^All/ }).click();

  // Clicking a land hit opens the land record.
  await hit(`${token} Plot`).click();
  await expect(page).toHaveURL(new RegExp(`/lands/${land.id}$`));
  await expect(page.getByRole('heading', { name: `${token} Plot` })).toBeVisible();

  // Searching from the results page and clicking an expense opens the expense edit drawer.
  await page.goto('/search');
  await results.getByLabel('Search Setout').fill(token);
  await expect(page).toHaveURL(/\/search\?q=/);
  await hit(`${token} Cement`).click();
  await expect(page.getByRole('dialog', { name: 'Edit Expense' })).toBeVisible();
});
