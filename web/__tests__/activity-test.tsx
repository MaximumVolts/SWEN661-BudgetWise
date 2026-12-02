// Transactions, a transaction's detail, Spending and a spending category in the web app.
import { screen, waitFor, within } from '@testing-library/react';
import { heading, navigate, pageReady, renderApp, route, sandboxServices, TEST_BUDGETS } from './support/app';

const main = () => within(screen.getByRole('main'));
const dayGroups = () => document.querySelectorAll('.day-group');

test('Transactions: grouped by day, searched, cleared, and filtered with a picker', async () => {
  const { user } = await renderApp('/transactions');
  expect(heading()).toBe('Transactions');
  const all = dayGroups().length;
  expect(all).toBeGreaterThan(1);

  const search = screen.getByRole('searchbox', { name: 'Search transactions' });
  await user.type(search, 'zzzz-nothing');
  expect(await screen.findByText('No transactions found')).toBeInTheDocument();
  expect(screen.getByText('Try a different search or clear the filters.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Clear search' }));
  await waitFor(() => expect(dayGroups().length).toBe(all));

  // A filter chip opens a list of choices; picking one filters the list.
  const filters = within(screen.getByRole('group', { name: 'Filters' })).getAllByRole('button');
  await user.click(filters[0]);
  const sheet = await screen.findByRole('dialog');
  const choices = within(sheet).getAllByRole('button').filter((b) => b.classList.contains('choice'));
  await user.click(choices.at(-1)!);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await pageReady();
});

test('Transactions opened for a search (from the search box) start with it', async () => {
  await renderApp('/transactions?q=uber');
  expect(screen.getByRole('searchbox', { name: 'Search transactions' })).toHaveValue('uber');
});

test('A transaction: details, categories (the first is the main one), its budget and a note', async () => {
  const { user, app } = await renderApp('/transactions', await sandboxServices({ budgets: TEST_BUDGETS }));
  await user.click(dayGroups()[0].querySelector('button')!);
  await waitFor(() => expect(route()).toMatch(/^\/transaction\//));
  await pageReady();
  expect(screen.getByText('Merchant')).toBeInTheDocument();

  // Pick a category that isn't chosen: it's added (or becomes the main one).
  const chips = within(screen.getByRole('group', { name: 'Categories' })).getAllByRole('button', { pressed: false });
  await user.click(chips[0]);
  await waitFor(() => expect(chips[0]).toHaveAttribute('aria-pressed', 'true'));

  // A note, through the prompt dialog.
  await user.click(main().getByRole('button', { name: /Add a note|Edit note/ }));
  const dialog = await screen.findByRole('dialog');
  const input = within(dialog).getByRole('textbox');
  await user.clear(input);
  await user.type(input, 'Team lunch{Enter}');
  expect(await screen.findByText('Team lunch')).toBeInTheDocument();
  expect(app.database).toBeDefined();

  // Not built yet: it says so.
  await user.click(screen.getByRole('button', { name: 'New category' }));
  expect(await screen.findByText('New category is not implemented yet.')).toBeInTheDocument();

  const budget = screen.queryByRole('heading', { name: 'Budget', level: 2 });
  if (budget) {
    await user.click(within(budget.closest('section')!).getByRole('button'));
    await waitFor(() => expect(route()).toMatch(/^\/budget-category\//));
    await pageReady();
  }
  await user.click(screen.getByRole('button', { name: 'Back' }));
  await waitFor(() => expect(route()).toMatch(/^\/transaction\//));
});

test('Spending: by category for a period, a category of its own, and back', async () => {
  const { user } = await renderApp('/spending');
  expect(heading()).toBe('Spending');
  const periods = within(screen.getByRole('radiogroup', { name: 'Period' })).getAllByRole('radio');
  expect(periods.length).toBeGreaterThan(1);
  await user.click(periods[1]);
  await waitFor(() => expect(periods[1]).toBeChecked());
  await pageReady();

  const rows = document.querySelectorAll<HTMLButtonElement>('.category-row');
  if (rows.length === 0) {
    expect(screen.getByText('No spending in this period')).toBeInTheDocument();
    await user.click(periods[0]);
    await pageReady();
  }
  await user.click(document.querySelector<HTMLButtonElement>('.category-row')!);
  await waitFor(() => expect(route()).toMatch(/^\/spending-category\//));
  await pageReady();
  expect(main().getByText('Transactions', { selector: '.stat__label' })).toBeInTheDocument();
  expect(main().getByText('Average')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Back' }));
  await waitFor(() => expect(route()).toBe('/spending'));
});

test('Spending: a custom range is not built yet, and says so', async () => {
  const { user } = await renderApp('/spending');
  await user.click(screen.getByRole('button', { name: 'Custom range' }));
  expect(await screen.findByText('Custom date ranges are not implemented yet.')).toBeInTheDocument();
});

test('A spending category opened directly, for a range', async () => {
  await renderApp('/spending');
  const first = document.querySelector<HTMLButtonElement>('.category-row');
  expect(first).not.toBeNull();
  await navigate('/spending-category/food?range=0');
  expect(heading()).toBeTruthy();
});
