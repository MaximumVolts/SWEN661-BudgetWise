// The frame around the signed-in pages: navigation that changes with the window (sidebar, rail,
// bottom bar + More drawer), the search box, keyboard shortcuts, and the connection/update banners.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { setViewport, VIEWPORTS } from '../test/browser';
import { useUiStore } from '../src/state/uiStore';
import { heading, navigate, pageReady, renderApp, route } from './support/app';

const mainNav = () => screen.getByRole('navigation', { name: 'Main' });

describe('navigation at each width', () => {
  test('desktop (1440 px): the full sidebar, breadcrumb and search box', async () => {
    VIEWPORTS.desktop();
    const { user } = await renderApp('/');
    expect(document.querySelector('.shell--desktop')).not.toBeNull();
    expect(within(mainNav()).getByRole('link', { name: 'Transactions' })).toBeInTheDocument();
    expect(screen.getByText('Tools')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Search transactions or go to a page' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Keyboard shortcuts' })).toBeInTheDocument();

    // The current section is marked, for sight and screen readers.
    await user.click(within(mainNav()).getByRole('link', { name: 'Budgets' }));
    await waitFor(() => expect(route()).toBe('/budgets'));
    await pageReady();
    expect(within(mainNav()).getByRole('link', { name: 'Budgets' })).toHaveAttribute('aria-current', 'page');

    // The signed-in user, at the foot of the sidebar, opens Profile.
    await user.click(document.querySelector<HTMLButtonElement>('.sidebar__profile')!);
    await waitFor(() => expect(route()).toBe('/profile'));
  });

  test('tablet (768 px): a rail with short labels, and a search button instead of the box', async () => {
    VIEWPORTS.tablet();
    const { user } = await renderApp('/');
    expect(document.querySelector('.shell--tablet')).not.toBeNull();
    expect(within(mainNav()).getByText('Activity')).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /Search/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Search transactions' }));
    await waitFor(() => expect(route()).toMatch(/^\/transactions/));
  });

  test('phone (375 px, touch): a bottom tab bar, and More opens a drawer with the rest', async () => {
    VIEWPORTS.phone();
    const { user } = await renderApp('/');
    expect(document.querySelector('.shell--phone')).not.toBeNull();
    expect(document.querySelector('.tabbar')).not.toBeNull();
    expect(document.querySelector('.sidebar')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Keyboard shortcuts' })).toBeNull();

    const more = screen.getByRole('button', { name: 'More' });
    expect(more).toHaveAttribute('aria-expanded', 'false');
    await user.click(more);
    const drawer = screen.getByRole('dialog', { name: 'More' });
    expect(more).toHaveAttribute('aria-expanded', 'true');
    await user.click(within(drawer).getByRole('link', { name: 'Savings goals' }));
    await waitFor(() => expect(route()).toBe('/goals'));
    await pageReady();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(useUiStore.getState().drawerOpen).toBe(false);

    await user.click(screen.getByRole('button', { name: 'More' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    await user.click(within(mainNav()).getByRole('link', { name: 'Bills' }));
    await waitFor(() => expect(route()).toBe('/bills'));
  });

  test('resizing the window switches the navigation as it goes', async () => {
    await renderApp('/');
    expect(document.querySelector('.sidebar')).not.toBeNull();
    setViewport(375, { coarse: true });
    await waitFor(() => expect(document.querySelector('.tabbar')).not.toBeNull());
    setViewport(900);
    await waitFor(() => expect(document.querySelector('.shell--tablet')).not.toBeNull());
    setViewport(1280);
    await waitFor(() => expect(document.querySelector('.shell--desktop')).not.toBeNull());
  });

  test('the logo goes Home; Notifications and Profile are in the top bar', async () => {
    const { user } = await renderApp('/bills');
    await user.click(screen.getByRole('button', { name: /^Notifications/ }));
    await waitFor(() => expect(route()).toBe('/notifications'));
    await pageReady();
    await user.click(screen.getByRole('button', { name: /^Profile/ }));
    await waitFor(() => expect(route()).toBe('/profile'));
    await pageReady();
    await user.click(document.querySelector<HTMLElement>('.sidebar .brand')!);
    await waitFor(() => expect(route()).toBe('/'));
  });
});

describe('search box (desktop)', () => {
  test('pages to jump to as you type, chosen with the arrow keys; Enter opens it', async () => {
    const { user } = await renderApp('/');
    const box = screen.getByRole('combobox', { name: 'Search transactions or go to a page' });
    await user.click(box);
    await user.type(box, 'bud');
    const list = screen.getByRole('listbox', { name: 'Search results' });
    const options = within(list).getAllByRole('option');
    expect(options[0]).toHaveTextContent('Search transactions for “bud”');
    expect(options.some((o) => /Go to Budgets/.test(o.textContent!))).toBe(true);

    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(box).toHaveAttribute('aria-activedescendant', options[1].id);
    expect(options[1]).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowUp}');
    expect(box).toHaveAttribute('aria-activedescendant', options[0].id);
    await user.keyboard('{Enter}');
    await waitFor(() => expect(route()).toBe('/transactions?q=bud'));
    await pageReady();
    expect(box).toHaveValue('');
  });

  test('a result can be clicked; Esc clears and leaves', async () => {
    const { user } = await renderApp('/');
    const box = screen.getByRole('combobox', { name: 'Search transactions or go to a page' });
    await user.type(box, 'goal');
    await user.click(within(screen.getByRole('listbox')).getAllByRole('option').find((o) => /Go to/.test(o.textContent!))!);
    await waitFor(() => expect(route()).toBe('/goals'));
    await pageReady();

    await user.type(box, 'zz');
    await user.keyboard('{Escape}');
    expect(box).toHaveValue('');
    expect(box).not.toHaveFocus();
    expect(box).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('keyboard shortcuts', () => {
  test('Ctrl + a number opens that section; Ctrl + K goes to the search box', async () => {
    const { user } = await renderApp('/');
    await user.keyboard('{Control>}2{/Control}');
    await waitFor(() => expect(route()).toBe('/transactions'));
    await pageReady();
    await user.keyboard('{Control>}k{/Control}');
    expect(screen.getByRole('combobox', { name: /Search/ })).toHaveFocus();
  });

  test('? lists the shortcuts (not while typing); Esc closes the list', async () => {
    const { user } = await renderApp('/');
    act(() => (document.getElementById('main') as HTMLElement).focus());
    await user.keyboard('?');
    const help = await screen.findByRole('dialog');
    expect(help.querySelectorAll('dt').length).toBeGreaterThan(3);
    expect(help.querySelectorAll('kbd').length).toBeGreaterThan(3);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    // Typing a ? in a field is just a ?.
    const box = screen.getByRole('combobox', { name: /Search/ });
    await user.type(box, '?');
    expect(box).toHaveValue('?');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('the shortcuts button opens the same list; while a dialog is open, shortcuts wait', async () => {
    const { user } = await renderApp('/');
    await user.click(screen.getByRole('button', { name: 'Keyboard shortcuts' }));
    await screen.findByRole('dialog');
    await user.keyboard('{Control>}3{/Control}');
    expect(route()).toBe('/');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }));
  });

  test('Ctrl + N on a page with a "new" action starts one; Alt + arrows are left to the browser', async () => {
    const { user } = await renderApp('/bills');
    await user.keyboard('{Control>}n{/Control}');
    await waitFor(() => expect(route()).toBe('/bill-form'));
    await pageReady();
    fireEvent.keyDown(window, { key: 'ArrowLeft', altKey: true });
    expect(route()).toBe('/bill-form');
  });

  test('after moving to another page, focus goes to the page and the window scrolls to the top', async () => {
    const scrollTo = jest.spyOn(window, 'scrollTo');
    const { user } = await renderApp('/');
    await user.click(within(mainNav()).getByRole('link', { name: 'Spending' }));
    await waitFor(() => expect(route()).toBe('/spending'));
    await pageReady();
    expect(document.getElementById('main')).toHaveFocus();
    expect(scrollTo).toHaveBeenCalled();
  });
});

describe('banners', () => {
  test('offline: a bar says what still works, and goes once back online', async () => {
    await renderApp('/');
    act(() => {
      Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
      window.dispatchEvent(new Event('offline'));
    });
    expect(await screen.findByText(/You’re offline/)).toBeInTheDocument();
    act(() => {
      Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
      window.dispatchEvent(new Event('online'));
    });
    await waitFor(() => expect(screen.queryByText(/You’re offline/)).toBeNull());
  });

  test('a new version: "Update now" applies it', async () => {
    const apply = jest.fn();
    const { user } = await renderApp('/');
    act(() => useUiStore.getState().setApplyUpdate(apply));
    await user.click(await screen.findByRole('button', { name: 'Update now' }));
    expect(apply).toHaveBeenCalled();
    act(() => useUiStore.getState().setApplyUpdate(undefined));
  });

  test('ready offline: said once', async () => {
    await renderApp('/');
    act(() => useUiStore.getState().setOfflineReady(true));
    expect(await screen.findByText('Pace is ready to work offline.')).toBeInTheDocument();
    act(() => useUiStore.getState().setOfflineReady(false));
  });

  test('the browser offers to install: Install app shows the prompt, then goes', async () => {
    const prompt = jest.fn(async () => {});
    const { user } = await renderApp('/');
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt, userChoice: Promise.resolve({ outcome: 'accepted' as const }) });
    act(() => {
      window.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);
    await user.click(await screen.findByRole('button', { name: 'Install app' }));
    expect(prompt).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Install app' })).toBeNull());

    // Once installed, the offer goes for good.
    act(() => {
      window.dispatchEvent(Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt, userChoice: Promise.resolve({ outcome: 'dismissed' as const }) }));
    });
    await screen.findByRole('button', { name: 'Install app' });
    act(() => {
      window.dispatchEvent(new Event('appinstalled'));
    });
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Install app' })).toBeNull());
  });
});

test('notices: read out, closed with their button, and focus returns to the page', async () => {
  const { user } = await renderApp('/spending');
  await user.click(screen.getByRole('button', { name: 'Custom range' }));
  const close = await screen.findByRole('button', { name: 'Close message' });
  act(() => close.focus());
  await user.keyboard('{Enter}');
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Close message' })).toBeNull());
  expect(document.getElementById('main')).toHaveFocus();
  expect(heading()).toBe('Spending');
});

test('Back on the first page of the app goes Home instead of leaving it', async () => {
  const { user } = await renderApp('/accounts');
  await user.click(screen.getByRole('button', { name: 'Back' }));
  await waitFor(() => expect(route()).toBe('/'));
  await pageReady();
  await navigate('/accounts');
  await user.click(screen.getByRole('button', { name: 'Back' }));
  await waitFor(() => expect(route()).toBe('/'));
});
