// Budgets (overview, a category, the form, managing them) and Bills (upcoming, recurring, a bill,
// adding and editing one) in the web app.
import { screen, waitFor, within } from '@testing-library/react';
import { heading, navigate, pageReady, renderApp, route, sandboxServices, TEST_BUDGETS } from './support/app';

const field = (name: string) => document.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
const choice = (label: string | RegExp) => within(screen.getByRole('dialog')).getByRole('button', { name: label });
const isoInDays = (days: number) => {
  const d = new Date(2026, 9, 12 + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

describe('Budgets', () => {
  test('the overview: a tile per budget, months to choose from, and a category to open', async () => {
    const { user } = await renderApp('/budgets', await sandboxServices({ budgets: TEST_BUDGETS }));
    expect(heading()).toBe('Budgets');
    // The months load first, then that month's overview.
    const tiles = within(await screen.findByRole('list', { name: 'Budgets' })).getAllByRole('button');
    expect(tiles.length).toBe(Object.keys(TEST_BUDGETS).length);
    const months = within(screen.getByRole('radiogroup', { name: 'Month' })).getAllByRole('radio');
    await user.click(months[0]);
    await waitFor(() => expect(months[0]).toBeChecked());
    await pageReady();

    await user.click(within(await screen.findByRole('list', { name: 'Budgets' })).getAllByRole('button')[0]);
    await waitFor(() => expect(route()).toMatch(/^\/budget-category\//));
    await pageReady();
    expect(screen.getByRole('heading', { name: 'Recent transactions' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await waitFor(() => expect(route()).toMatch(/^\/budget-form\?id=/));
    await pageReady();
    expect(heading()).toBe('Edit budget');
  });

  test('none yet: an empty state that starts the first one', async () => {
    const { user } = await renderApp('/budgets');
    expect(await screen.findByText('No budgets yet')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Create a budget' }));
    await waitFor(() => expect(route()).toBe('/budget-form'));
  });

  test('a new budget: the form checks it, then saves it', async () => {
    const { user } = await renderApp('/budget-form');
    expect(heading()).toBe('New budget');
    await user.click(screen.getByRole('button', { name: 'Create budget' }));
    await waitFor(() => expect(document.querySelectorAll('[aria-invalid="true"]').length).toBeGreaterThan(0));

    const category = screen.getByRole('combobox', { name: 'Category' });
    await user.selectOptions(category, within(category).getAllByRole('option').filter((o) => !(o as HTMLOptionElement).disabled)[0]);
    await user.clear(field('limit'));
    await user.type(field('limit'), '250');
    await user.click(screen.getByRole('button', { name: 'Create budget' }));
    await waitFor(() => expect(route()).not.toBe('/budget-form'));
    await pageReady();
    await navigate('/budgets');
    expect(within(await screen.findByRole('list', { name: 'Budgets' })).getAllByRole('button')).toHaveLength(1);
    expect(screen.getByRole('main').textContent).toContain('$250');
  });

  test('editing a budget can delete it, after asking', async () => {
    const { user } = await renderApp('/budgets', await sandboxServices({ budgets: { food: 400 } }));
    await navigate('/budget-form?id=food');
    expect(heading()).toBe('Edit budget');
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const ask = await screen.findByRole('alertdialog');
    expect(within(ask).getByText(/monthly limit will be removed/)).toBeInTheDocument();
    await user.click(within(ask).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(route()).not.toMatch(/budget-form/));
  });

  test('managing budget categories: edit or delete each', async () => {
    const { user } = await renderApp('/manage-budgets', await sandboxServices({ budgets: { food: 400, transport: 150 } }));
    expect(heading()).toBe('Budget categories');
    const list = screen.getByRole('list', { name: 'Budgets' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    const deleteButtons = within(list).getAllByRole('button', { name: /^Delete .* budget$/ });
    await user.click(deleteButtons[0]);
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(within(screen.getByRole('list', { name: 'Budgets' })).getAllByRole('listitem')).toHaveLength(1));

    await user.click(within(screen.getByRole('list', { name: 'Budgets' })).getByRole('button', { name: /^Edit .* budget$/ }));
    await waitFor(() => expect(route()).toMatch(/^\/budget-form\?id=/));
    await pageReady();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(route()).toBe('/manage-budgets'));
    await pageReady();
    await user.click(screen.getByRole('button', { name: /New|Add/ }));
    await waitFor(() => expect(route()).toBe('/budget-form'));
  });

  test('the overview header: manage, and new', async () => {
    const { user } = await renderApp('/budgets', await sandboxServices({ budgets: { food: 400 } }));
    await user.click(screen.getByRole('button', { name: /Manage|Categories/ }));
    await waitFor(() => expect(route()).toBe('/manage-budgets'));
    await pageReady();
    await navigate('/budgets');
    await user.click(screen.getAllByRole('button', { name: /New budget|Add|New/ })[0]);
    await waitFor(() => expect(route()).toBe('/budget-form'));
  });
});

describe('Bills', () => {
  test('upcoming and recurring, switched with the segmented control', async () => {
    const { user } = await renderApp('/bills');
    expect(heading()).toBe('Bills');
    const tabs = within(screen.getByRole('radiogroup', { name: 'Show' })).getAllByRole('radio');
    expect(tabs[0]).toBeChecked();
    await user.click(tabs[1]);
    await waitFor(() => expect(route()).toBe('/bills?view=recurring'));
    await pageReady();
    expect(screen.getByText('Every month')).toBeInTheDocument();
    expect(screen.getByText('Every year')).toBeInTheDocument();
    await user.click(within(screen.getByRole('radiogroup', { name: 'Show' })).getAllByRole('radio')[0]);
    await waitFor(() => expect(route()).toBe('/bills?view=upcoming'));
  });

  test('adding a recurring expense: checked, saved, listed, then edited and deleted from its menu', async () => {
    const { user } = await renderApp('/bills?view=recurring', await sandboxServices({ linkBank: false }));
    expect(screen.getByText('No recurring expenses yet')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add bill' }));
    await waitFor(() => expect(route()).toBe('/bill-form'));
    await pageReady();
    expect(heading()).toBe('Add a recurring expense');

    await user.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(document.querySelectorAll('.field__error').length).toBeGreaterThan(1));
    await user.type(field('name'), 'Rent');
    await user.type(field('amount'), '1250');
    await user.click(screen.getAllByRole('radio')[0]);
    await user.selectOptions(screen.getByRole('combobox', { name: 'How often' }), within(screen.getByRole('combobox', { name: 'How often' })).getAllByRole('option')[0]);
    await user.type(field('firstDue'), isoInDays(5));
    const category = screen.getByRole('combobox', { name: 'Category' });
    await user.selectOptions(category, within(category).getAllByRole('option').filter((o) => !(o as HTMLOptionElement).disabled)[0]);
    await user.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(route()).not.toBe('/bill-form'));
    await pageReady();
    await navigate('/bills?view=recurring');
    expect(screen.getByText('Rent')).toBeInTheDocument();
    expect(screen.getByText('Added by you')).toBeInTheDocument();

    // Its menu: the actions BillService allows for it.
    await user.click(screen.getByRole('button', { name: 'Actions for Rent' }));
    expect(choice('Edit')).toBeInTheDocument();
    await user.click(choice('Edit'));
    await waitFor(() => expect(route()).toMatch(/^\/bill-form\?id=/));
    await pageReady();
    expect(heading()).toBe('Edit recurring expense');
    await user.clear(field('amount'));
    await user.type(field('amount'), '1300');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(route()).not.toMatch(/bill-form/));
    await pageReady();

    await navigate('/bills?view=recurring');
    await user.click(screen.getByRole('button', { name: 'Actions for Rent' }));
    await user.click(choice('Delete'));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByText('Rent')).toBeNull());
  });

  test('a detected bill: its page, pausing and resuming tracking, and its payments', async () => {
    const { user } = await renderApp('/bills?view=recurring');
    const first = document.querySelector<HTMLButtonElement>('.list-row__link');
    expect(first).not.toBeNull();
    await user.click(first!);
    await waitFor(() => expect(route()).toMatch(/^\/bill\//));
    await pageReady();
    expect(screen.getByText('Category')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Payments' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Pause tracking' }));
    expect(await screen.findByRole('button', { name: 'Resume tracking' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Resume tracking' }));
    expect(await screen.findByRole('button', { name: 'Pause tracking' })).toBeInTheDocument();

    const payment = within(screen.getByRole('heading', { name: 'Payments' }).closest('section')!).queryAllByRole('button')[0];
    if (payment) {
      await user.click(payment);
      await waitFor(() => expect(route()).toMatch(/^\/transaction\//));
      await pageReady();
      await user.click(screen.getByRole('button', { name: 'Back' }));
      await waitFor(() => expect(route()).toMatch(/^\/bill\//));
      await pageReady();
    }
  });

  test('the menu of a detected bill: view details, mark paid, and Esc closes it', async () => {
    const { user } = await renderApp('/bills?view=recurring');
    const menus = screen.getAllByRole('button', { name: /^Actions for / });
    await user.click(menus[0]);
    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    // Focus goes back to the button that opened it.
    expect(document.activeElement).toBe(menus[0]);

    await user.click(menus[0]);
    const markPaid = within(await screen.findByRole('dialog')).queryByRole('button', { name: 'Mark next payment as paid' });
    if (markPaid) {
      await user.click(markPaid);
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      await user.click(screen.getAllByRole('button', { name: /^Actions for / })[0]);
    }
    await user.click(choice('View details'));
    await waitFor(() => expect(route()).toMatch(/^\/bill\//));
  });

  test('upcoming bills open their page', async () => {
    const { user } = await renderApp('/bills');
    const rows = within(screen.getByRole('main')).getAllByRole('listitem');
    expect(rows.length).toBeGreaterThan(0);
    await user.click(rows[0].querySelector('button')!);
    await waitFor(() => expect(route()).toMatch(/^\/bill\//));
  });

  test('with nothing due: an empty state', async () => {
    const { user } = await renderApp('/bills', await sandboxServices({ linkBank: false }));
    expect(screen.getByText('Nothing due')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add a bill' }));
    await waitFor(() => expect(route()).toBe('/bill-form'));
    await pageReady();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(route()).toBe('/bills'));
  });
});
