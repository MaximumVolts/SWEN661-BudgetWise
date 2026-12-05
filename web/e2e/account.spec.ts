// Flow 1: getting started. Sign up (with the form's validation), set up, reach Home; sign out and
// back in; and a link into the app while signed out returns there after signing in.
import { expect, test } from '@playwright/test';
import { fillCreateAccount, heading, newUser, signIn, signUp, watchConsole } from './support';

test('sign up: validation at each field, then onboarding and Home', async ({ page }) => {
  const problems = watchConsole(page);
  await page.goto('/');
  // Signed out: the app sends you to sign in.
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(heading(page)).toHaveText('Welcome back');
  await page.getByRole('button', { name: 'Create an account' }).click();

  // An empty form: every problem is shown at its field, and focus goes to the first.
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText(/Please fix the \d+ highlighted fields/).first()).toBeVisible();
  const name = page.getByLabel('Name', { exact: true });
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(name).toBeFocused();

  // Passwords that don't match.
  const user = newUser();
  await fillCreateAccount(page, user);
  await page.getByLabel('Confirm password').fill('different1');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByLabel('Confirm password')).toHaveAttribute('aria-invalid', 'true');
  await page.getByLabel('Confirm password').fill(user.password);
  await page.getByRole('button', { name: 'Create account' }).click();

  // Onboarding: choose priorities and how you're paid.
  await expect(page).toHaveURL(/\/onboarding$/);
  await expect(heading(page)).toHaveText('What should Pace help with?');
  const firstPriority = page.locator('.chips .chip').first();
  await firstPriority.click();
  await expect(firstPriority).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.radio-card').first().click();
  await page.getByRole('button', { name: 'Continue' }).click();

  // Connect bank: needs consent first; put off for now.
  await expect(page).toHaveURL(/\/connect-bank$/);
  await expect(page.getByRole('button', { name: 'Connect test bank' })).toBeDisabled();
  await page.getByRole('button', { name: 'Not now' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(heading(page)).toHaveText('Home');
  await expect(page.getByText('No bank connected yet')).toBeVisible();
  expect(problems).toEqual([]);
});

test('sign out and back in; a wrong password is refused', async ({ page }) => {
  const user = await signUp(page);
  // In-app navigation: a full page load would sign out already.
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/sign-in$/);

  await page.getByLabel('Username').fill(user.username);
  await page.getByLabel('Password').fill('wrong-password1');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.locator('[aria-invalid="true"]').first()).toBeVisible();
  await expect(page).toHaveURL(/\/sign-in$/);

  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(heading(page)).toHaveText('Home');
});

test('a link into the app while signed out opens it after signing in', async ({ page }) => {
  const user = await signUp(page);
  // Reloading signs you out (sessions aren't kept); the account stays on the device.
  await page.goto('/bills?view=recurring');
  await expect(page).toHaveURL(/\/sign-in$/);
  await signIn(page, user);
  await expect(page).toHaveURL(/\/bills\?view=recurring$/);
  await expect(heading(page)).toHaveText('Bills');
});

test('an unknown address says so, with a way back', async ({ page }) => {
  await page.goto('/no-such-page');
  await expect(heading(page)).toHaveText('Page not found');
  await page.getByRole('button', { name: 'Go to the start' }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
});
