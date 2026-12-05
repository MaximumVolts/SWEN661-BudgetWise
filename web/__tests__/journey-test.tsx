// The sign-up journey in the web app (React Testing Library on the real app): signing in, creating
// an account (and its validation), resetting a password, onboarding and connecting the bank.
import { screen, waitFor, within } from '@testing-library/react';
import { heading, pageReady, renderApp, route, sandboxServices } from './support/app';

const field = (name: string) => document.querySelector<HTMLInputElement>(`[name="${name}"]`)!;

describe('signed out', () => {
  test('a page in the app sends you to sign in, then back to it once signed in', async () => {
    const app = await sandboxServices({ linkBank: false });
    await app.services.auth.signOut();
    const { user } = await renderApp('/bills?view=recurring', app);
    expect(route()).toBe('/sign-in');
    expect(heading()).toBe('Welcome back');
    expect(document.title).toContain('Welcome back');

    await user.type(field('username'), 'ada');
    await user.type(field('password'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(route()).toBe('/bills?view=recurring'));
    await pageReady();
    expect(heading()).toBe('Bills');
  });

  test('a wrong password marks the field and keeps you on sign in', async () => {
    const app = await sandboxServices({ linkBank: false });
    await app.services.auth.signOut();
    const { user } = await renderApp('/sign-in', app);
    await user.type(field('username'), 'ada');
    await user.type(field('password'), 'wrong-pass1');
    await user.keyboard('{Enter}');
    await waitFor(() => expect(document.querySelector('[aria-invalid="true"]')).not.toBeNull());
    expect(route()).toBe('/sign-in');
  });

  test('creating an account: every problem is shown at its field, focus goes to the first', async () => {
    const { user } = await renderApp('/sign-in', await sandboxServices({ signIn: false }));
    await user.click(screen.getByRole('button', { name: 'Create an account' }));
    await waitFor(() => expect(heading()).toBe('Start your Pace account'));

    await user.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(document.querySelectorAll('.field__error').length).toBeGreaterThan(2));
    // Listed at the top of the form, and said in the notice (read out by screen readers).
    expect(within(screen.getByRole('form', { name: 'Create account' })).getByText(/Please fix the \d+ highlighted fields/)).toBeInTheDocument();
    expect(within(screen.getAllByRole('status').find((s) => s.classList.contains('notice-region'))!).getByText(/Please fix/)).toBeInTheDocument();
    expect(document.activeElement).toBe(field('name'));
    expect(field('name')).toHaveAttribute('aria-invalid', 'true');
    // The message is tied to its field for screen readers.
    expect(field('name').getAttribute('aria-describedby')).toMatch(/-error$/);

    await user.type(field('name'), 'Grace');
    await user.type(field('username'), 'grace');
    await user.type(field('password'), 'compiler1');
    await user.type(field('confirmPassword'), 'compiler1');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Question' }), screen.getAllByRole('option')[1]);
    await user.type(field('securityAnswer'), 'cobol');
    await user.type(field('plaidClientId'), '0123456789abcdef01234567');
    await user.type(field('plaidSecret'), '0123456789abcdef0123456789abcd');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    // Onboarding: no way back to the sign-up form.
    await waitFor(() => expect(route()).toBe('/onboarding'));
    await pageReady();
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    const chip = screen.getAllByRole('button', { pressed: false })[0];
    await user.click(chip);
    expect(chip).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getAllByRole('radio')[0]);
    const patterns = screen.getByRole('switch', { name: 'Show patterns and icons on charts' });
    await user.click(patterns);
    expect(patterns).toHaveAttribute('aria-checked', 'true');
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    // Connect bank: the button waits for consent; the sandbox bank links through Plaid.
    await waitFor(() => expect(route()).toBe('/connect-bank'));
    await screen.findByRole('heading', { name: 'Connect your bank' });
    const connect = screen.getByRole('button', { name: 'Connect test bank' });
    expect(connect).toBeDisabled();
    await user.click(screen.getByRole('checkbox'));
    expect(connect).toBeEnabled();
    await user.click(connect);
    await waitFor(() => expect(route()).toBe('/'), { timeout: 10000 });
    await pageReady();
    expect(heading()).toBe('Home');
  });

  test('onboarding can be skipped, and connecting the bank put off', async () => {
    const app = await sandboxServices({ signIn: false });
    const { user } = await renderApp('/create-account', app);
    await user.type(field('name'), 'Lin');
    await user.type(field('username'), 'lin');
    await user.type(field('password'), 'pass1word');
    await user.type(field('confirmPassword'), 'pass1word');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Question' }), screen.getAllByRole('option')[2]);
    await user.type(field('securityAnswer'), 'blue');
    await user.type(field('plaidClientId'), '0123456789abcdef01234567');
    await user.type(field('plaidSecret'), '0123456789abcdef0123456789abcd');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(route()).toBe('/onboarding'));
    await pageReady();
    await user.click(screen.getByRole('button', { name: 'Skip for now' }));
    await waitFor(() => expect(route()).toBe('/connect-bank'));
    await screen.findByRole('heading', { name: 'Connect your bank' });
    // Back from connecting the bank returns to onboarding, where setup starts: no Back from there.
    await user.click(screen.getByRole('button', { name: 'Back' }));
    await waitFor(() => expect(route()).toBe('/onboarding'));
    await pageReady();
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Skip for now' }));
    await waitFor(() => expect(route()).toBe('/connect-bank'));
    await screen.findByRole('heading', { name: 'Connect your bank' });
    await user.click(screen.getByRole('button', { name: 'Not now' }));
    await waitFor(() => expect(route()).toBe('/'));
    await pageReady();
    expect(within(screen.getByRole('main')).getByText('No bank connected yet')).toBeInTheDocument();
  });

  test('resetting a forgotten password', async () => {
    const app = await sandboxServices({ linkBank: false });
    await app.services.auth.signOut();
    const { user } = await renderApp('/sign-in', app);
    await user.click(screen.getByRole('button', { name: 'Forgot password?' }));
    await waitFor(() => expect(heading()).toBe('Reset your password'));

    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(field('username')).toHaveAttribute('aria-invalid', 'true'));
    await user.type(field('username'), 'ada');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await screen.findByText('What was the name of your first pet?');

    await user.type(field('securityAnswer'), 'rex');
    await user.type(field('password'), 'newpass123');
    await user.type(field('confirmPassword'), 'newpass123');
    await user.click(screen.getByRole('button', { name: 'Reset password' }));
    await waitFor(() => expect(route()).toBe('/'), { timeout: 10000 });
    await pageReady();
    expect(await app.services.auth.signIn('ada', 'newpass123')).toBeDefined();
  });

  test('from reset password, Sign in and Back return to sign in', async () => {
    const app = await sandboxServices({ linkBank: false });
    await app.services.auth.signOut();
    const { user } = await renderApp('/forgot-password', app);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(route()).toBe('/sign-in'));
    await pageReady();
    await user.click(screen.getByRole('button', { name: 'Forgot password?' }));
    await waitFor(() => expect(route()).toBe('/forgot-password'));
    await pageReady();
    await user.click(screen.getByRole('button', { name: 'Back' }));
    await waitFor(() => expect(route()).toBe('/sign-in'));
    await pageReady();
    // And from creating an account, "Sign in" goes back too.
    await user.click(screen.getByRole('button', { name: 'Create an account' }));
    await waitFor(() => expect(route()).toBe('/create-account'));
    await pageReady();
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(route()).toBe('/sign-in'));
  });
});

test('an unknown address says so, and offers the way to the start', async () => {
  const { user } = await renderApp('/no-such-page');
  expect(heading()).toBe('Page not found');
  await user.click(screen.getByRole('button', { name: 'Go to the start' }));
  await waitFor(() => expect(route()).toBe('/'));
});

test('a signed-in user opening sign in is sent to the app', async () => {
  await renderApp('/sign-in');
  expect(route()).toBe('/');
});
