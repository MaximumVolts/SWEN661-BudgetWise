// The tools in the web app: savings goals, the cash flow projection with expected income, trends,
// and the Monthly Comparison (periods, the table, customizing it, and exporting it).
import { screen, waitFor, within } from '@testing-library/react';
import { heading, navigate, pageReady, renderApp, route, sandboxServices } from './support/app';

const field = (name: string) => document.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
const dialog = () => screen.getByRole('dialog');
const choices = () => within(dialog()).getAllByRole('button').filter((b) => b.classList.contains('choice'));

describe('Savings goals', () => {
  test('none yet, then one created through the form (checked first), then money added to it', async () => {
    const { user } = await renderApp('/goals');
    expect(heading()).toBe('Savings goals');
    expect(screen.getByText('No goals yet')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Create a goal' }));
    await waitFor(() => expect(route()).toBe('/goal-form'));
    await pageReady();
    expect(heading()).toBe('New goal');

    await user.click(screen.getByRole('button', { name: 'Create goal' }));
    await waitFor(() => expect(document.querySelectorAll('[aria-invalid="true"]').length).toBeGreaterThan(0));
    await user.type(field('name'), 'Emergency fund');
    await user.type(field('target'), '5000');
    await user.type(field('saved'), '250');
    await user.type(field('targetDate'), '2027-06-30');
    await user.click(screen.getAllByRole('radio', { name: /.+/ }).find((r) => (r as HTMLInputElement).name === 'icon')!);
    await user.click(screen.getByRole('button', { name: 'Create goal' }));
    await waitFor(() => expect(route()).toBe('/goals'));
    await pageReady();
    const goals = screen.getByRole('list', { name: 'Goals' });
    expect(within(goals).getByText('Emergency fund')).toBeInTheDocument();

    await user.click(within(goals).getByRole('button', { name: /Add money/ }));
    await user.type(within(dialog()).getByRole('textbox', { name: 'Amount' }), '100');
    await user.click(within(dialog()).getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(screen.getByRole('main').textContent).toContain('$350'));

    // Editing a goal isn't built yet: it says so.
    await user.click(within(goals).getByRole('button', { name: /^Edit / }));
    expect(await screen.findByText('Editing goals is not implemented yet.')).toBeInTheDocument();
  });

  test('the form: Cancel goes back', async () => {
    const { user } = await renderApp('/goals');
    await user.click(screen.getByRole('button', { name: 'New goal' }));
    await waitFor(() => expect(route()).toBe('/goal-form'));
    await pageReady();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(route()).toBe('/goals'));
  });
});

describe('Cash flow', () => {
  test('the projection, its range and income scenario, and expected income added and removed', async () => {
    const { user } = await renderApp('/cash-flow');
    expect(heading()).toBe('Cash flow projection');
    expect(screen.getAllByRole('img').some((i) => /Lowest|\$/.test(i.getAttribute('aria-label') ?? ''))).toBe(true);
    const range = within(screen.getByRole('radiogroup', { name: 'Range' })).getAllByRole('radio');
    await user.click(range.at(-1)!);
    await waitFor(() => expect(within(screen.getByRole('radiogroup', { name: 'Range' })).getAllByRole('radio').at(-1)).toBeChecked());
    const scenario = within(screen.getByRole('radiogroup', { name: 'Income scenario' })).getAllByRole('radio');
    await user.click(scenario.at(-1)!);
    await waitFor(() => expect(within(screen.getByRole('radiogroup', { name: 'Income scenario' })).getAllByRole('radio').at(-1)).toBeChecked());

    await user.click(screen.getByRole('button', { name: 'Expected income' }));
    await waitFor(() => expect(route()).toBe('/expected-income-form'));
    await pageReady();
    await user.click(screen.getByRole('button', { name: 'Add income' }));
    await waitFor(() => expect(document.querySelectorAll('[aria-invalid="true"]').length).toBeGreaterThan(0));
    await user.type(field('name'), 'Tax refund');
    await user.type(field('amount'), '640');
    await user.type(field('date'), '2026-10-22');
    await user.click(screen.getByRole('button', { name: 'Add income' }));
    await waitFor(() => expect(route()).toBe('/cash-flow'));
    await pageReady();
    expect(screen.getByText('Tax refund')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove Tax refund' }));
    const ask = await screen.findByRole('alertdialog');
    await user.click(within(ask).getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(screen.queryByText('Tax refund')).toBeNull());
  });

  test('the income form: Cancel goes back', async () => {
    const { user } = await renderApp('/cash-flow');
    await navigate('/expected-income-form');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(route()).toBe('/cash-flow'));
  });
});

test('Trends: each opens the transactions behind it', async () => {
  const { user } = await renderApp('/trends');
  expect(heading()).toBe('Plaid TrendScore');
  const list = screen.queryByRole('list', { name: 'Trends' });
  if (!list) {
    expect(screen.getByText('No trends yet')).toBeInTheDocument();
    return;
  }
  await user.click(within(list).getAllByRole('button')[0]);
  await waitFor(() => expect(route()).toMatch(/^\/transactions/));
});

test('Trends before any bank data: an empty state', async () => {
  await renderApp('/trends', await sandboxServices({ linkBank: false }));
  expect(screen.getByText('No trends yet')).toBeInTheDocument();
});

describe('Monthly Comparison', () => {
  test('two months as a table: periods picked, swapped, compared, made compact, and exported', async () => {
    const { user, app } = await renderApp('/comparison');
    expect(heading()).toBe('Monthly Comparison');
    const table = screen.getByRole('table');
    expect(within(table).getByRole('columnheader', { name: 'Category' })).toBeInTheDocument();
    expect(within(table).getAllByRole('row').length).toBeGreaterThan(2);

    // Period A from its picker.
    await user.click(screen.getByRole('button', { name: /Period A/ }));
    await user.click(choices().at(-1)!);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await user.click(screen.getByRole('button', { name: 'Swap periods' }));
    const compare = screen.getByRole('button', { name: 'Compare' });
    if (!compare.hasAttribute('disabled')) await user.click(compare);
    await pageReady();

    await user.click(screen.getByRole('button', { name: 'Compact' }));
    expect(await screen.findByRole('button', { name: 'Comfortable' })).toBeInTheDocument();
    expect(document.querySelector('.table-wrap--compact')).not.toBeNull();

    await user.click(screen.getByRole('button', { name: 'CSV' }));
    await waitFor(() => expect(app.saver.saved.some((f) => f.format === 'csv')).toBe(true));
    await user.click(screen.getByRole('button', { name: 'PDF' }));
    await waitFor(() => expect(app.saver.saved.some((f) => f.format === 'pdf')).toBe(true));
  });

  test('a category row expands to its merchants', async () => {
    const { user } = await renderApp('/comparison');
    const expanders = screen.queryAllByRole('button', { expanded: false });
    if (expanders.length === 0) return;
    await user.click(expanders[0]);
    expect(expanders[0]).toHaveAttribute('aria-expanded', 'true');
    await user.click(expanders[0]);
    expect(expanders[0]).toHaveAttribute('aria-expanded', 'false');
  });

  test('Customize: data and visual settings in a panel, applied, reset or cancelled', async () => {
    const { user } = await renderApp('/comparison');
    await user.click(screen.getByRole('button', { name: 'Customize' }));
    const panel = dialog();
    expect(within(panel).getByRole('heading', { name: 'Customize' })).toBeInTheDocument();

    // Data: no categories chosen is a problem the panel explains; Apply waits until it's fixed.
    const boxes = within(panel).getAllByRole('checkbox');
    for (const box of boxes) if ((box as HTMLInputElement).checked) await user.click(box);
    expect(within(panel).getByRole('alert')).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: 'Apply changes' })).toBeDisabled();
    await user.click(within(panel).getByRole('button', { name: /Select all|All/ }));
    expect(within(panel).queryByRole('alert')).toBeNull();
    for (const name of ['Show cents', 'Percent change', 'Negative amounts in parentheses', 'Expand a category to see its merchants']) {
      await user.click(within(panel).getByRole('switch', { name }));
    }

    // Visual.
    await user.click(within(within(panel).getByRole('radiogroup', { name: 'Customize' })).getAllByRole('radio')[1]);
    for (const name of ['Summary cards', 'Arrows', 'Text labels (Up / Down)', 'Compact rows', 'Patterns on the change card', 'Status colors', 'Title', 'Period']) {
      await user.click(within(panel).getByRole('switch', { name }));
    }
    const highlight = within(panel).queryAllByRole('button').find((b) => b.classList.contains('setting-button'));
    if (highlight) {
      await user.click(highlight);
      const sheet = screen.getAllByRole('dialog').at(-1)!;
      await user.click(within(sheet).getAllByRole('button').filter((b) => b.classList.contains('choice'))[1]);
    }
    await user.click(within(panel).getByRole('button', { name: 'Apply changes' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await screen.findByText('Customization applied')).toBeInTheDocument();

    // Open again: Reset puts the defaults back in the panel; Cancel keeps what was applied.
    await user.click(screen.getByRole('button', { name: 'Customize' }));
    await user.click(within(dialog()).getByRole('button', { name: 'Reset' }));
    await user.click(within(dialog()).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});
