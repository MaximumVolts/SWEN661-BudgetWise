// Home, Accounts and Add account in the web app: what they show from the sandbox bank, and where
// their buttons go.
import { screen, waitFor, within } from '@testing-library/react';
import { heading, navigate, pageReady, renderApp, route, sandboxServices, TEST_BUDGETS } from './support/app';

const section = (title: string) => screen.getByRole('heading', { name: title, level: 2 }).closest('section')!;

test('Home shows spending, accounts, recent transactions, the budget and upcoming bills', async () => {
  const { user } = await renderApp('/', await sandboxServices({ budgets: TEST_BUDGETS }));
  expect(heading()).toBe('Home');
  expect(document.title).toContain('Home');
  // The spending chart is one image, named with what it shows.
  expect(screen.getAllByRole('img').some((img) => /\$/.test(img.getAttribute('aria-label') ?? ''))).toBe(true);
  expect(within(section('Accounts')).getAllByRole('listitem').length).toBeGreaterThan(0);
  expect(within(section('Recent transactions')).getAllByRole('listitem').length).toBeGreaterThan(0);
  expect(within(section('Your budget')).getAllByRole('progressbar').length).toBeGreaterThan(1);

  await user.click(within(section('Recent transactions')).getByRole('button', { name: 'See all' }));
  await waitFor(() => expect(route()).toBe('/transactions'));
  await pageReady();
});

test('Home links: a transaction, an account, a budget category, a bill and a tool', async () => {
  const { user } = await renderApp('/', await sandboxServices({ budgets: TEST_BUDGETS }));
  await user.click(within(section('Recent transactions')).getAllByRole('button')[1]);
  await waitFor(() => expect(route()).toMatch(/^\/transaction\//));
  await pageReady();
  await navigate('/');

  await user.click(within(section('Accounts')).getAllByRole('listitem')[0].querySelector('button')!);
  await waitFor(() => expect(route()).toBe('/accounts'));
  await pageReady();
  await navigate('/');

  await user.click(within(section('Your budget')).getAllByRole('button')[1]);
  await waitFor(() => expect(route()).toMatch(/^\/budget-category\//));
  await pageReady();
  await navigate('/');

  await user.click(within(section('Your budget')).getByRole('button', { name: 'See budget' }));
  await waitFor(() => expect(route()).toBe('/budgets'));
  await pageReady();
  await navigate('/');

  const bills = within(section('Upcoming bills')).queryAllByRole('listitem');
  if (bills.length) {
    await user.click(bills[0].querySelector('button')!);
    await waitFor(() => expect(route()).toMatch(/^\/bill\//));
    await pageReady();
    await navigate('/');
  }
  await user.click(within(section('Upcoming bills')).getByRole('button', { name: 'See all' }));
  await waitFor(() => expect(route()).toMatch(/^\/bills/));
  await pageReady();
  await navigate('/');

  const tools = within(section('More tools')).getAllByRole('button');
  expect(tools.length).toBeGreaterThan(2);
  await user.click(tools[0]);
  await waitFor(() => expect(route()).not.toBe('/'));
  await pageReady();
  await navigate('/');

  await user.click(within(section('Accounts')).getByRole('button', { name: 'Add account' }));
  await waitFor(() => expect(route()).toBe('/add-account'));
});

test('Home with a trend and payday estimate: their buttons work, and Sync syncs', async () => {
  const app = await sandboxServices({ budgets: TEST_BUDGETS });
  const { user } = await renderApp('/', app);
  const before = app.plaid.requests.length;
  await user.click(screen.getByRole('button', { name: 'Sync' }));
  await waitFor(() => expect(app.plaid.requests.length).toBeGreaterThan(before));

  const payday = screen.queryByRole('button', { name: 'About payday estimate' });
  if (payday) {
    await user.click(payday);
    expect(await screen.findByText('Estimated from the recurring deposits your bank detected.')).toBeInTheDocument();
  }
  const trends = screen.queryByRole('heading', { name: 'Trends for you' });
  if (trends) {
    const card = trends.closest('section')!;
    await user.click(within(card).getAllByRole('button').at(-1)!);
    await waitFor(() => expect(route()).toMatch(/^\/transactions/));
    await pageReady();
  }
});

test('Home before a bank is linked or a budget made: says so, and offers to set them up', async () => {
  const { user } = await renderApp('/', await sandboxServices({ linkBank: false }));
  expect(screen.getByText('No bank connected yet')).toBeInTheDocument();
  expect(screen.getByText('No budgets yet')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Set up budgets' }));
  await waitFor(() => expect(route()).toBe('/budgets'));
  await pageReady();
  await navigate('/');
  await user.click(screen.getByRole('button', { name: 'Connect a bank' }));
  await waitFor(() => expect(route()).toBe('/add-account'));
});

test('Accounts: cash and owed totals, accounts by bank, and managing connections', async () => {
  const { user } = await renderApp('/accounts');
  expect(heading()).toBe('Accounts');
  expect(screen.getByText('Cash')).toBeInTheDocument();
  expect(screen.getByText('Owed')).toBeInTheDocument();
  expect(within(screen.getByRole('main')).getAllByRole('list').length).toBeGreaterThan(0);

  // An account row says what's coming; managing connections is on Profile.
  await user.click(within(screen.getByRole('main')).getAllByRole('listitem')[0].querySelector('button')!);
  expect(await screen.findByText('Account details are not implemented yet.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Manage bank connections' }));
  await waitFor(() => expect(route()).toBe('/profile'));
  await pageReady();
  await navigate('/accounts');

  await user.click(screen.getByRole('button', { name: 'Add' }));
  await waitFor(() => expect(route()).toBe('/add-account'));
  await pageReady();
  await user.click(screen.getByRole('button', { name: 'Back' }));
  await waitFor(() => expect(route()).toBe('/accounts'));
});

test('Accounts with no bank: an empty state that offers to connect one', async () => {
  const { user } = await renderApp('/accounts', await sandboxServices({ linkBank: false }));
  expect(screen.getByText('No accounts')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Connect a bank' }));
  await waitFor(() => expect(route()).toBe('/add-account'));
});

test('Add account: choose a test bank and connect it', async () => {
  const app = await sandboxServices({ linkBank: false });
  const { user } = await renderApp('/add-account', app);
  expect(heading()).toBe('Add an account');
  const banks = screen.getAllByRole('radio');
  expect(banks.length).toBeGreaterThan(1);
  await user.click(banks[0]);
  const connect = screen.getByRole('button', { name: /^Connect / });
  expect(connect).toBeEnabled();
  await user.click(connect);
  await waitFor(() => expect(route()).not.toBe('/add-account'), { timeout: 10000 });
  await pageReady();
  expect(await app.services.bankLink.connections()).toHaveLength(1);
});
