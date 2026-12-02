// Flows 2–3: the money a user manages themselves. A recurring bill (validated, listed, kept on the
// device across visits, edited and deleted from its menu); a budget; and a savings goal with money
// added to it.
import { expect, test } from '@playwright/test';
import { heading, isoInDays, savedOnDevice, signIn, signUp, watchConsole } from './support';

test('a recurring bill: added, listed, still there next visit, edited, then deleted', async ({ page }) => {
  const problems = watchConsole(page);
  const user = await signUp(page);
  await page.getByRole('link', { name: 'Bills' }).click();
  await page.getByRole('radiogroup', { name: 'Show' }).getByText('Recurring').click();
  await expect(page.getByText('No recurring expenses yet')).toBeVisible();

  await page.getByRole('button', { name: 'Add bill' }).click();
  await expect(heading(page)).toHaveText('Add a recurring expense');
  // Nothing filled in: the form says what's missing.
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByLabel('Name')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('Name')).toBeFocused();

  await page.getByLabel('Name').fill('Rent');
  await page.getByLabel('Amount').fill('1250');
  await page.locator('input[name="kind"]').first().check();
  await page.getByLabel('Next payment').fill(isoInDays(5));
  await page.getByLabel('Category').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page).not.toHaveURL(/bill-form/);
  await savedOnDevice(page, 'Rent');

  await page.goto('/bills?view=recurring');
  // A full page load signs you out; the bill is kept on the device.
  await signIn(page, user);
  await expect(page).toHaveURL(/\/bills\?view=recurring$/);
  await expect(page.locator('.list-row__title', { hasText: 'Rent' })).toBeVisible();
  await expect(page.getByText('Added by you')).toBeVisible();

  // Edit, from its menu.
  await page.getByRole('button', { name: 'Actions for Rent' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Edit' }).click();
  await expect(heading(page)).toHaveText('Edit recurring expense');
  await page.getByLabel('Amount').fill('1300');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('link', { name: 'Bills' }).click();
  await page.getByRole('radiogroup', { name: 'Show' }).getByText('Recurring').click();
  await expect(page.getByRole('main')).toContainText('$1,300');

  // Delete, after confirming.
  await page.getByRole('button', { name: 'Actions for Rent' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  const confirm = page.getByRole('alertdialog');
  await expect(confirm).toContainText('Stop tracking Rent?');
  await confirm.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('No recurring expenses yet')).toBeVisible();
  expect(problems).toEqual([]);
});

test('a budget: created for a category, shown on Budgets, then removed', async ({ page }) => {
  await signUp(page);
  await page.getByRole('link', { name: 'Budgets' }).click();
  await page.getByRole('button', { name: 'Create a budget' }).click();
  await expect(heading(page)).toHaveText('New budget');
  await page.getByRole('button', { name: 'Create budget' }).click();
  await expect(page.locator('[aria-invalid="true"]').first()).toBeVisible();

  await page.getByLabel('Category').selectOption({ index: 1 });
  await page.getByLabel('Monthly limit').fill('400');
  await page.getByRole('button', { name: 'Create budget' }).click();
  await page.getByRole('link', { name: 'Budgets' }).click();
  const budgets = page.getByRole('list', { name: 'Budgets' });
  await expect(budgets.getByRole('button')).toHaveCount(1);
  await expect(page.getByRole('main')).toContainText('$400');

  // Removed from Manage, after confirming. (In-app links: a full page load would sign out.)
  await page.getByRole('link', { name: 'Budgets' }).click();
  await page.getByRole('button', { name: 'Manage' }).click();
  await expect(heading(page)).toHaveText('Budget categories');
  await page.getByRole('button', { name: /^Delete .* budget$/ }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('No budgets yet')).toBeVisible();
});

test('a savings goal: created, then money added in a dialog', async ({ page }) => {
  await signUp(page);
  await page.getByRole('link', { name: 'Savings goals' }).click();
  await expect(heading(page)).toHaveText('Savings goals');
  await page.getByRole('button', { name: 'Create a goal' }).click();
  await page.getByLabel('Name').fill('Emergency fund');
  await page.getByLabel('Target', { exact: true }).fill('5000');
  await page.getByLabel('Saved so far').fill('250');
  await page.getByRole('button', { name: 'Create goal' }).click();
  await expect(heading(page)).toHaveText('Savings goals');
  const goals = page.getByRole('list', { name: 'Goals' });
  await expect(goals).toContainText('Emergency fund');
  await expect(goals.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '5');

  await goals.getByRole('button', { name: 'Add money' }).click();
  const dialog = page.getByRole('dialog', { name: /Add to Emergency fund/ });
  await dialog.getByLabel('Amount').fill('250');
  await dialog.getByRole('button', { name: 'Add' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(goals.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '10');
  await expect(page.getByRole('main')).toContainText('$500');
});
