// The web app's reusable components and state (web/src/ui, web/src/state), rendered on their own
// with React Testing Library: what they show in each state, and what they do with the keyboard.
import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode, useState } from 'react';
import type { GoalsController } from '../../src/controllers/goalsController';
import type { SavingsGoal } from '../../src/models/goal';
import { setViewport } from '../test/browser';
import { useDocumentTitle } from '../src/hooks/useDocumentTitle';
import { useElementWidth } from '../src/hooks/useElementWidth';
import { useLayout } from '../src/hooks/useMediaQuery';
import { AppProviders } from '../src/state/AppProviders';
import { useDialogs } from '../src/state/DialogContext';
import { useNotice } from '../src/state/NoticeContext';
import { useDisplay } from '../src/state/PreferencesContext';
import { createShortcutRegistry, usePageShortcut, usePageShortcuts, useShortcutsHelp } from '../src/state/ShortcutsContext';
import { AsyncContent } from '../src/ui/AsyncContent';
import { Button, IconButton } from '../src/ui/Button';
import { BarChart, CashFlowChart, SpendChart } from '../src/ui/charts';
import { Icon, iconFor, IconTile } from '../src/ui/Icon';
import { Modal } from '../src/ui/Modal';
import { Amount, Change, ProgressBar, StatusBadge } from '../src/ui/money';
import { ListRow } from '../src/ui/page';
import { SegmentedControl } from '../src/ui/SegmentedControl';
import { GoalsPage } from '../src/views/pages/tools';
import { sandboxServices } from './support/app';

/** [ui] inside the app's providers, on test services. */
async function renderInApp(ui: ReactNode, opts: Parameters<typeof sandboxServices>[0] = { linkBank: false }) {
  const app = await sandboxServices(opts);
  const view = render(<AppProviders services={app.services}>{ui}</AppProviders>);
  return { ...view, app, user: userEvent.setup() };
}

describe('Goals cards', () => {
  const goal = (g: Partial<SavingsGoal>): SavingsGoal => ({ id: g.name ?? 'x', iconKey: 'savings', contributions: [], ...g });
  const controller = (goals: SavingsGoal[]): GoalsController =>
    ({
      state: { status: 'ready', data: { totalSaved: undefined, subtitle: 'All your goals', goals } },
      reload: jest.fn(),
      addGoal: jest.fn(),
      editGoal: jest.fn(),
      contribute: jest.fn(),
      back: jest.fn(),
    }) as unknown as GoalsController;

  test('each card shows what is known: progress, what is left or reached, a tip, contributions', async () => {
    const c = controller([
      goal({ name: 'Trip', saved: 300, target: 1000, tip: 'Save $50 a week to get there by June', tipHighlight: '$50 a week', subtitle: 'By June' }),
      goal({ name: 'Laptop', saved: 1500, target: 1200, contributions: [{ dateLabel: 'Oct 1', amount: 200 } as never], tip: 'No highlight here' }),
      goal({ name: undefined }),
    ]);
    const { user } = await renderInApp(<GoalsPage c={c} />);
    const cards = within(screen.getByRole('list', { name: 'Goals' })).getAllByRole('listitem').filter((li) => li.classList.contains('goal'));
    expect(cards).toHaveLength(3);

    const [trip, laptop, unnamed] = cards;
    expect(within(trip).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '30');
    expect(within(trip).getByText('$700.00 to go')).toBeInTheDocument();
    expect(within(trip).getByText('$50 a week').tagName).toBe('STRONG');
    expect(within(laptop).getByText('Goal reached')).toBeInTheDocument();
    expect(within(laptop).getByText('Recent contributions')).toBeInTheDocument();
    expect(within(unnamed).getByRole('heading', { name: 'Unnamed goal' })).toBeInTheDocument();
    expect(within(unnamed).getAllByText('--')).toHaveLength(2);
    expect(within(unnamed).getByText('Progress isn’t available for this goal.')).toBeInTheDocument();
    expect(screen.getAllByText('--').length).toBeGreaterThan(2); // the total, unknown too

    await user.click(within(trip).getByRole('button', { name: 'Add money' }));
    expect(c.contribute).toHaveBeenCalledWith(expect.objectContaining({ name: 'Trip' }));
    await user.click(within(unnamed).getByRole('button', { name: 'Edit Unnamed goal' }));
    expect(c.editGoal).toHaveBeenCalled();
  });
});

describe('AsyncContent', () => {
  test('loading is marked busy; an error offers Try again; data renders', async () => {
    const retry = jest.fn();
    const user = userEvent.setup();
    const { rerender } = render(<AsyncContent state={{ status: 'loading' }}>{() => null}</AsyncContent>);
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
    rerender(
      <AsyncContent state={{ status: 'loading' }} skeleton="none">
        {() => null}
      </AsyncContent>,
    );
    expect(document.querySelector('.skeleton')).toBeNull();

    rerender(
      <AsyncContent state={{ status: 'error', error: 'Couldn’t load.' }} onRetry={retry}>
        {() => null}
      </AsyncContent>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t load.');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalled();
    rerender(<AsyncContent state={{ status: 'error', error: 'No retry' }}>{() => null}</AsyncContent>);
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();

    rerender(<AsyncContent state={{ status: 'ready', data: 'Hello' }}>{(d) => <p>{d}</p>}</AsyncContent>);
    expect(screen.getByText('Hello')).toBeInTheDocument();
  });
});

describe('Modal', () => {
  function Opener({ kind }: { kind?: 'sheet' | 'dialog' | 'panel' }) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Open
        </button>
        {open && (
          <Modal title="Pick one" subtitle="Any will do" kind={kind} alert={kind === 'dialog'} onClose={() => setOpen(false)} footer={<button type="button">OK</button>}>
            <p>Body</p>
          </Modal>
        )}
      </>
    );
  }

  test('opens modal, named by its title; Esc, Close and the backdrop close it; focus returns', async () => {
    const user = userEvent.setup();
    render(<Opener kind="sheet" />);
    const open = screen.getByRole('button', { name: 'Open' });
    await user.click(open);
    const dialog = screen.getByRole('dialog', { name: 'Pick one' });
    expect(dialog).toHaveClass('modal--sheet');
    expect(within(dialog).getByText('Any will do')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(open).toHaveFocus();

    await user.click(open);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();

    await user.click(open);
    await user.click(screen.getByText('Body')); // inside: stays open
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('dialog')); // the backdrop
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('Tab and Shift+Tab go round the dialog’s controls, never out of it', async () => {
    const user = userEvent.setup();
    render(<Opener kind="sheet" />);
    await user.click(screen.getByRole('button', { name: 'Open' }));
    const dialog = screen.getByRole('dialog');
    const close = within(dialog).getByRole('button', { name: 'Close' });
    const ok = within(dialog).getByRole('button', { name: 'OK' });
    close.focus();
    await user.tab();
    expect(ok).toHaveFocus();
    await user.tab(); // past the last: back to the first
    expect(close).toHaveFocus();
    await user.tab({ shift: true }); // before the first: the last
    expect(ok).toHaveFocus();
  });

  test('a long reference list is a focusable, named region, so the keyboard can scroll it', () => {
    render(
      <Modal title="Shortcuts" onClose={() => {}} scrollLabel="Shortcuts list">
        <p>Lots of text</p>
      </Modal>,
    );
    expect(screen.getByRole('region', { name: 'Shortcuts list' })).toHaveAttribute('tabindex', '0');
  });

  test('an alert is an alertdialog', async () => {
    const user = userEvent.setup();
    render(<Opener kind="dialog" />);
    await user.click(screen.getByRole('button', { name: 'Open' }));
    expect(screen.getByRole('alertdialog', { name: 'Pick one' })).toBeInTheDocument();
  });
});

describe('dialogs (confirm, choose, prompt)', () => {
  function Asker({ onResult }: { onResult(v: unknown): void }) {
    const { confirm, choose, promptText } = useDialogs();
    return (
      <>
        <button type="button" onClick={async () => onResult(await confirm({ title: 'Delete it?', message: 'Gone for good.', action: 'Delete' }))}>
          confirm
        </button>
        <button
          type="button"
          onClick={async () =>
            onResult(await choose({ title: 'Theme', subtitle: 'Pick', selectedId: 'b', options: [{ id: 'a', label: 'Light', icon: 'light-mode' }, { id: 'b', label: 'Dark' }, { id: 'c', label: 'Remove', destructive: true }] }))
          }
        >
          choose
        </button>
        <button type="button" onClick={async () => onResult(await promptText({ title: 'Add to fund', label: 'Amount', initial: '5', action: 'Add' }))}>
          prompt
        </button>
      </>
    );
  }

  test('each resolves with the answer, or nothing when dismissed', async () => {
    const results: unknown[] = [];
    const { user } = await renderInApp(<Asker onResult={(v) => results.push(v)} />);

    await user.click(screen.getByRole('button', { name: 'confirm' }));
    expect(within(screen.getByRole('alertdialog', { name: 'Delete it?' })).getByText('Gone for good.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'confirm' }));
    await user.keyboard('{Escape}');

    await user.click(screen.getByRole('button', { name: 'choose' }));
    const sheet = screen.getByRole('dialog', { name: 'Theme' });
    expect(within(sheet).getByRole('button', { name: /Dark/ })).toHaveAttribute('aria-current', 'true');
    expect(within(sheet).getByRole('button', { name: /Dark/ })).toHaveFocus();
    expect(within(sheet).getByRole('button', { name: 'Remove' })).toHaveClass('choice--destructive');
    await user.click(within(sheet).getByRole('button', { name: 'Light' }));
    await user.click(screen.getByRole('button', { name: 'choose' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }));

    await user.click(screen.getByRole('button', { name: 'prompt' }));
    const amount = within(screen.getByRole('dialog', { name: 'Add to fund' })).getByRole('textbox', { name: 'Amount' });
    expect(amount).toHaveValue('5');
    expect(amount).toHaveAttribute('inputmode', 'decimal');
    await user.clear(amount);
    await user.type(amount, '25{Enter}');
    await user.click(screen.getByRole('button', { name: 'prompt' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(results).toEqual([true, false, 'a', undefined, '25', undefined]));
  });

  test('outside their providers, the hooks say so', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useDialogs())).toThrow(/DialogProvider/);
    expect(() => renderHook(() => useNotice())).toThrow(/NoticeProvider/);
    expect(() => renderHook(() => useDisplay())).toThrow(/PreferencesProvider/);
    expect(() => renderHook(() => useShortcutsHelp())).toThrow(/ShortcutsProvider/);
    expect(() => renderHook(() => usePageShortcuts())).toThrow(/ShortcutsProvider/);
    spy.mockRestore();
  });
});

describe('notices', () => {
  function Notifier() {
    const notify = useNotice();
    return (
      <button type="button" onClick={() => notify('Saved')}>
        notify
      </button>
    );
  }

  test('go after a few seconds, but not while the pointer is on one; "Keep messages" keeps them', async () => {
    const { user, app } = await renderInApp(<Notifier />);
    jest.useFakeTimers();
    try {
      act(() => screen.getByRole('button', { name: 'notify' }).click());
      const notice = screen.getByText('Saved').closest('.notice')!;
      // (The pause takes effect once React has handled the pointer; then the clock moves.)
      fireEvent.pointerEnter(notice);
      await act(() => jest.advanceTimersByTimeAsync(60_000));
      expect(screen.getByText('Saved')).toBeInTheDocument();
      fireEvent.pointerLeave(notice);
      await act(() => jest.advanceTimersByTimeAsync(60_000));
      expect(screen.queryByText('Saved')).toBeNull();
    } finally {
      jest.useRealTimers();
    }

    await act(() => app.services.settings.setKeepNotices(true));
    jest.useFakeTimers();
    try {
      act(() => screen.getByRole('button', { name: 'notify' }).click());
      await act(() => jest.advanceTimersByTimeAsync(120_000));
      expect(screen.getByText('Saved')).toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
    await user.click(screen.getByRole('button', { name: 'Close message' }));
    expect(screen.queryByText('Saved')).toBeNull();
  });

  test('do not go while their Close button has focus', async () => {
    await renderInApp(<Notifier />);
    jest.useFakeTimers();
    try {
      act(() => screen.getByRole('button', { name: 'notify' }).click());
      act(() => screen.getByRole('button', { name: 'Close message' }).focus());
      await act(() => jest.advanceTimersByTimeAsync(60_000));
      expect(screen.getByText('Saved')).toBeInTheDocument();
      act(() => screen.getByRole('button', { name: 'Close message' }).blur());
      await act(() => jest.advanceTimersByTimeAsync(60_000));
      expect(screen.queryByText('Saved')).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('page shortcuts', () => {
  test('the registry runs the newest handler for an action, and none once it is removed', () => {
    const registry = createShortcutRegistry();
    const first = jest.fn();
    const second = jest.fn();
    expect(registry.run('save')).toBe(false);
    const offFirst = registry.register('save', first);
    const offSecond = registry.register('save', second);
    expect(registry.run('save')).toBe(true);
    expect(second).toHaveBeenCalledTimes(1);
    offSecond();
    offSecond(); // twice is harmless
    registry.run('save');
    expect(first).toHaveBeenCalledTimes(1);
    offFirst();
    expect(registry.run('save')).toBe(false);
  });

  test('a page offers a handler while it is shown, and only when it has one', async () => {
    const save = jest.fn();
    function Page({ handler }: { handler?: () => void }) {
      usePageShortcut('save', handler);
      const registry = usePageShortcuts();
      return (
        <button type="button" onClick={() => registry.run('save')}>
          run
        </button>
      );
    }
    const { rerender, user, app } = await renderInApp(<Page handler={save} />);
    await user.click(screen.getByRole('button', { name: 'run' }));
    expect(save).toHaveBeenCalledTimes(1);
    rerender(
      <AppProviders services={app.services}>
        <Page />
      </AppProviders>,
    );
    await user.click(screen.getByRole('button', { name: 'run' }));
    expect(save).toHaveBeenCalledTimes(1);
  });
});

describe('money and status', () => {
  test('amounts, signed amounts, changes and progress', async () => {
    await renderInApp(
      <>
        <Amount value={-12.5} />
        <Amount value={40} signed decimals={0} className="big" />
        <Change percent={12.4} />
        <Change percent={-4} />
        <Change percent={0} />
        <Change percent={8} upIsBad={false} />
        <Change />
        <ProgressBar value={1.7} label="Over" status="over" />
        <ProgressBar value={-1} label="Under" />
        <StatusBadge status="nearLimit" />
      </>,
    );
    expect(screen.getByText('+$40')).toHaveClass('amount--in', 'big');
    expect(screen.getByLabelText('Up 12%')).toHaveClass('change--bad');
    expect(screen.getByLabelText('Down 4%')).toHaveClass('change--good');
    expect(screen.getAllByText('No change').length).toBeGreaterThan(0);
    expect(screen.getByLabelText('Up 8%')).toHaveClass('change--good');
    expect(screen.getByRole('progressbar', { name: 'Over' })).toHaveAttribute('aria-valuenow', '100');
    expect(screen.getByRole('progressbar', { name: 'Under' })).toHaveAttribute('aria-valuenow', '0');
    expect(screen.getByText('Near limit')).toBeInTheDocument();
  });

  test('colorblind mode adds shapes to statuses and a pattern to bars over their limit', async () => {
    const { app } = await renderInApp(
      <>
        <ProgressBar value={1.2} label="Over" status="over" />
        <StatusBadge status="over" />
      </>,
    );
    await act(() => app.services.settings.setColorblindMode(true));
    await waitFor(() => expect(document.querySelector('.progress__bar--pattern')).not.toBeNull());
    expect(document.querySelector('.status .icon')).not.toBeNull();
  });
});

describe('charts', () => {
  test('bars, spending and cash flow: one image each, named with their numbers', async () => {
    const { app } = await renderInApp(
      <>
        <BarChart bars={[{ label: 'W1', value: 120, semanticLabel: 'Week of Oct 5' }, { label: '', value: 0 }, { label: 'W3', value: 80 }]} highlighted={2} label="Spending" />
        <BarChart bars={[]} label="Nothing" />
        <SpendChart chart={{ actual: [0, 40, 90], projected: [90, 150, 210], previous: [0, 60, 120, 180, 200] }} label="This month: $90" />
        <SpendChart chart={{ actual: [], projected: [], previous: [] }} label="Empty" />
        <CashFlowChart chart={{ values: [1200, -150, 900, 2000], xLabels: ['Oct', 'Nov', 'Dec'], gridValues: [0, 1000, 2000], lowIndex: 1, lowLabel: 'Low −$150', endLabel: '$2,000' }} label="Cash flow" />
        <CashFlowChart chart={{ values: [500], xLabels: [], gridValues: [] }} label="One point" />
      </>,
    );
    const images = screen.getAllByRole('img');
    expect(images.find((i) => i.getAttribute('aria-label')!.startsWith('Spending'))!.getAttribute('aria-label')).toBe('Spending: Week of Oct 5 $120, $0, W3 $80');
    expect(screen.getByRole('img', { name: 'This month: $90' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Cash flow' })).toBeInTheDocument();
    expect(screen.getByText('Low −$150')).toBeInTheDocument();

    // "Show values on charts" writes the amounts on the bars.
    await act(() => app.services.settings.setShowChartValues(true));
    await waitFor(() => expect(screen.getByRole('img', { name: /^Spending/ }).querySelectorAll('text').length).toBeGreaterThan(3));
  });
});

describe('small pieces', () => {
  test('buttons: busy blocks presses and says so; icon buttons are named, with a capped badge', async () => {
    const user = userEvent.setup();
    const press = jest.fn();
    render(
      <>
        <Button busy onClick={press}>
          Saving
        </Button>
        <Button variant="danger" icon="delete-outline" block className="x">
          Delete
        </Button>
        <IconButton icon="notifications-none" label="Notifications" badge={12} />
        <IconButton icon="close" label="Close" className="small" />
      </>,
    );
    const busy = screen.getByRole('button', { name: 'Saving' });
    expect(busy).toHaveAttribute('aria-busy', 'true');
    await user.click(busy);
    expect(press).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveClass('btn--danger', 'btn--block', 'x');
    expect(screen.getByRole('button', { name: 'Notifications, 12 new' })).toHaveTextContent('9+');
    expect(screen.getByRole('button', { name: 'Close' })).toHaveClass('icon-btn', 'small');
  });

  test('icons are decorative unless labelled; an unknown key gets the generic icon', () => {
    render(
      <>
        <Icon name="home" label="Home" />
        <Icon name="home" className="big" />
        <IconTile iconKey="no-such-key" highlight />
      </>,
    );
    expect(screen.getByRole('img', { name: 'Home' })).toBeInTheDocument();
    expect(document.querySelector('.icon.big')).toHaveAttribute('aria-hidden', 'true');
    expect(iconFor('no-such-key')).toBe('category');
    expect(iconFor('food')).not.toBe('category');
  });

  test('a list row: a button when it does something, plain otherwise', async () => {
    const open = jest.fn();
    const user = userEvent.setup();
    render(
      <ul>
        <ListRow iconKey="food" title="Groceries" subtitle="Today" trailing="$12" onClick={open} chevron label="Open groceries" />
        <ListRow icon="receipt" title="Plain" highlight />
      </ul>,
    );
    await user.click(screen.getByRole('button', { name: 'Open groceries' }));
    expect(open).toHaveBeenCalled();
    expect(screen.getByText('Plain').closest('button')).toBeNull();
  });

  test('segmented control: a radio group, arrow keys move the choice', async () => {
    const user = userEvent.setup();
    function Seg() {
      const [i, setI] = useState(0);
      return <SegmentedControl label="Period" options={['Week', 'Month', 'Year']} selected={i} onSelect={setI} />;
    }
    render(<Seg />);
    const radios = within(screen.getByRole('radiogroup', { name: 'Period' })).getAllByRole('radio');
    await user.click(radios[0]);
    await user.keyboard('{ArrowRight}');
    expect(radios[1]).toBeChecked();
    await user.click(radios[2]);
    expect(radios[2]).toBeChecked();
  });

  test('useDocumentTitle names the tab after the page', () => {
    const { rerender } = renderHook(({ t }) => useDocumentTitle(t), { initialProps: { t: 'Budgets' } });
    expect(document.title).toBe('Budgets · Pace');
    rerender({ t: '' });
    expect(document.title).toBe('Pace');
  });

  test('useLayout follows the window; useElementWidth measures, with a fallback', () => {
    const layout = renderHook(() => useLayout());
    expect(layout.result.current).toBe('desktop');
    setViewport(800);
    expect(layout.result.current).toBe('tablet');
    setViewport(360, { coarse: true });
    expect(layout.result.current).toBe('phone');

    const width = renderHook(() => useElementWidth(250));
    expect(width.result.current[1]).toBe(250); // nothing attached yet
  });
});
