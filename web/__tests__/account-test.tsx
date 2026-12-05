// Notifications, Settings, Profile and Statements in the web app.
import { screen, waitFor, within } from '@testing-library/react';
import { heading, navigate, pageReady, renderApp, route, sandboxServices, TEST_BUDGETS } from './support/app';

const field = (name: string) => document.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
const toggle = (name: string) => screen.getByRole('switch', { name });

test('Notifications: filtered, opened, and all marked read', async () => {
  // Budgets near or over their limits make notifications.
  const { user } = await renderApp('/notifications', await sandboxServices({ budgets: TEST_BUDGETS }));
  expect(heading()).toBe('Notifications');
  const list = await screen.findByRole('list', { name: 'Notifications' });
  expect(within(list).getAllByRole('listitem').length).toBeGreaterThan(0);

  // The filters (their labels carry counts, so they're looked up again after each change).
  const filters = () => within(screen.getByRole('radiogroup', { name: 'Show' })).getAllByRole('radio');
  await user.click(filters()[1]);
  await waitFor(() => expect(filters()[1]).toBeChecked());
  await user.click(filters()[0]);
  await waitFor(() => expect(filters()[0]).toBeChecked());

  await user.click(screen.getByRole('button', { name: /Mark all/ }));
  await waitFor(() => expect(screen.getByRole('radiogroup', { name: 'Show' }).textContent).toContain('All · 0 new'));
  expect(within(await screen.findByRole('list', { name: 'Notifications' })).queryByText('New')).toBeNull();

  // Opening one goes to what it's about.
  const first = within(await screen.findByRole('list', { name: 'Notifications' })).getAllByRole('button')[0];
  await user.click(first);
  await waitFor(() => expect(route()).not.toBe('/notifications'));
  await pageReady();
  await navigate('/notifications');
  await user.click(screen.getByRole('button', { name: 'Notification settings' }));
  await waitFor(() => expect(route()).toBe('/settings'));
});

test('Notifications when there are none: all caught up', async () => {
  await renderApp('/notifications', await sandboxServices({ linkBank: false }));
  expect(screen.getByText('You’re all caught up')).toBeInTheDocument();
});

describe('Settings', () => {
  test('display settings restyle the whole app at once', async () => {
    const { user } = await renderApp('/settings');
    expect(heading()).toBe('Settings');
    const root = document.documentElement;
    const before = root.style.getPropertyValue('--c-bg');
    await user.click(toggle('High contrast'));
    await waitFor(() => expect(root.dataset.contrast).toBe('high'));
    expect(root.style.getPropertyValue('--c-bg')).not.toBe(before);
    await user.click(toggle('High contrast'));
    await waitFor(() => expect(root.dataset.contrast).toBe('standard'));

    await user.click(toggle('Turn off animations'));
    await waitFor(() => expect(root.dataset.motion).toBe('off'));
    await user.click(toggle('Colorblind mode'));
    expect(await screen.findByText(/Colorblind mode on/)).toBeInTheDocument();
    for (const name of ['Show values on charts', 'Keep messages on screen', 'Single-key shortcuts', 'Budget alerts']) {
      const s = toggle(name);
      const was = s.getAttribute('aria-checked');
      await user.click(s);
      await waitFor(() => expect(toggle(name).getAttribute('aria-checked')).not.toBe(was));
    }
  });

  test('bill reminders, a test reminder, the theme, and the links to other pages', async () => {
    const { user, app } = await renderApp('/settings');
    await user.click(screen.getByRole('button', { name: /Bill reminders/ }));
    const sheet = screen.getByRole('dialog');
    const options = within(sheet).getAllByRole('button').filter((b) => b.classList.contains('choice'));
    await user.click(options.find((o) => !o.hasAttribute('aria-current')) ?? options[0]);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    await user.click(screen.getByRole('button', { name: /Send a test reminder|test reminder/i }));
    await waitFor(() => expect(app.notifications.shown.length).toBeGreaterThan(0));

    await user.click(screen.getByRole('button', { name: /Theme/ }));
    expect(await screen.findByText('Theme picker is not implemented yet.')).toBeInTheDocument();

    for (const [name, path] of [
      [/Linked accounts/, '/accounts'],
      [/Budget categories/, '/manage-budgets'],
      [/Statements/, '/statements'],
    ] as const) {
      await user.click(screen.getByRole('button', { name }));
      await waitFor(() => expect(route()).toBe(path));
      await pageReady();
      await navigate('/settings');
    }
    await user.click(document.querySelector<HTMLButtonElement>('.profile-card')!);
    await waitFor(() => expect(route()).toBe('/profile'));
  });

  test('signing out goes to sign in; deleting the account asks first', async () => {
    const { user } = await renderApp('/settings');
    await user.click(screen.getByRole('button', { name: 'Delete account' }));
    const ask = await screen.findByRole('alertdialog');
    expect(within(ask).getByText(/permanently deletes/)).toBeInTheDocument();
    await user.click(within(ask).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());

    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    const confirm = screen.queryByRole('alertdialog');
    if (confirm) await user.click(within(confirm).getAllByRole('button').at(-1)!);
    await waitFor(() => expect(route()).toBe('/sign-in'));
    await pageReady();
    // Signing in again starts at Home: the page you signed out from isn't one to return to.
    await user.type(field('username'), 'ada');
    await user.type(field('password'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(route()).toBe('/'));
  });

  test('deleting the account, confirmed, starts over', async () => {
    const { user } = await renderApp('/settings');
    await user.click(screen.getByRole('button', { name: 'Delete account' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(route()).toMatch(/^\/(sign-in|create-account)/));
  });
});

describe('Profile', () => {
  test('your details: checked, saved, and said so', async () => {
    const { user } = await renderApp('/profile');
    expect(heading()).toBe('Profile');
    await user.clear(field('name'));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(field('name')).toHaveAttribute('aria-invalid', 'true'));
    expect(document.activeElement).toBe(field('name'));
    await user.type(field('name'), 'Ada Lovelace');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Saved')).toBeInTheDocument();
  });

  test('bank connections: one removed after asking, and connecting another', async () => {
    const { user } = await renderApp('/profile');
    const remove = screen.getAllByRole('button', { name: /^Remove / })[0];
    await user.click(remove);
    await user.click(within(await screen.findByRole('alertdialog')).getAllByRole('button').at(-1)!);
    await waitFor(() => expect(screen.getByText('No bank connected')).toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: /Connect/ }));
    await waitFor(() => expect(screen.queryByText('No bank connected')).toBeNull(), { timeout: 10000 });
  });
});

test('Statements: an account and month, previewed, then downloaded as CSV or saved as PDF', async () => {
  const { user, app } = await renderApp('/statements');
  expect(heading()).toBe('Statements');
  const month = screen.getByRole('combobox', { name: 'Month' });
  const months = within(month).getAllByRole('option');
  await user.selectOptions(month, months.at(-1)!);
  const account = screen.getByRole('combobox', { name: 'Account' });
  await user.selectOptions(account, within(account).getAllByRole('option').at(-1)!);
  await pageReady();
  expect(screen.getByText('Money in')).toBeInTheDocument();

  const formats = within(screen.getByRole('radiogroup', { name: 'Format' })).getAllByRole('radio');
  const csv = formats.findIndex((r) => r.closest('label')!.textContent!.includes('CSV'));
  await user.click(formats[csv]);
  await user.click(screen.getByRole('button', { name: 'Download CSV' }));
  await waitFor(() => expect(app.saver.saved.at(-1)?.format).toBe('csv'));
  await user.click(formats[csv === 0 ? 1 : 0]);
  await user.click(screen.getByRole('button', { name: 'Save as PDF' }));
  await waitFor(() => expect(app.saver.saved.at(-1)?.format).toBe('pdf'));
});
