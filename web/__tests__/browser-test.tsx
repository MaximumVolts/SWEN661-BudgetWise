// The web app's dealings with the browser itself: the service worker (updates, offline, opening a
// page from a notification), the navigator on React Router, and the composition root that puts the
// browser repositories under the shared services. (main.tsx's one-tab lock: main-test.tsx.)
import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { createBrowserRouter, MemoryRouter, RouterProvider, useLocation } from 'react-router';
import type { AppNavigator } from '../../src/navigation/appNavigator';
import { setImportMetaEnv } from '../test/browser';
import { useServiceWorker } from '../src/hooks/useBrowserIntegration';
import { markStageStart, useAppNavigator, useCurrentPage, useCurrentSection, useJourneyStep } from '../src/navigation/appNavigator';
import { sectionOf } from '../src/navigation/paths';
import { createDeviceServices } from '../src/services/browserServices';
import { useUiStore } from '../src/state/uiStore';

// ── Service worker ────────────────────────────────────────────────────────────────────────────────

/** A ServiceWorker in [state] that records what the page posts to it. */
const worker = (state: ServiceWorkerState = 'installed') => Object.assign(new EventTarget(), { state, postMessage: jest.fn() });
type FakeWorker = ReturnType<typeof worker>;

function fakeServiceWorker({ controller, waiting, fail }: { controller?: boolean; waiting?: FakeWorker; fail?: boolean } = {}) {
  // A page with a controller has an active worker (the version running now).
  const registration = Object.assign(new EventTarget(), { waiting: waiting ?? null, installing: null as FakeWorker | null, active: controller ? worker('activated') : null });
  const container = Object.assign(new EventTarget(), {
    controller: controller ? {} : null,
    ready: Promise.resolve(registration),
    register: jest.fn(async () => {
      if (fail) throw new Error('blocked');
      return registration;
    }),
  });
  Object.defineProperty(navigator, 'serviceWorker', { value: container, configurable: true });
  return { container, registration };
}

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

describe('useServiceWorker (production builds)', () => {
  afterEach(() => {
    cleanup(); // unmount while the worker is still there to unsubscribe from
    delete (navigator as { serviceWorker?: unknown }).serviceWorker;
    act(() => useUiStore.setState({ applyUpdate: undefined, offlineReady: false }));
  });

  test('in development nothing is registered', () => {
    const { container } = fakeServiceWorker();
    renderHook(() => useServiceWorker(), { wrapper: MemoryRouter });
    expect(container.register).not.toHaveBeenCalled();
  });

  test('registers under the base path; the first install makes the app ready offline', async () => {
    setImportMetaEnv({ PROD: true, BASE_URL: '/SWEN661-BudgetWise/' });
    const { container, registration } = fakeServiceWorker();
    renderHook(() => useServiceWorker(), { wrapper: MemoryRouter });
    expect(container.register).toHaveBeenCalledWith('/SWEN661-BudgetWise/sw.js', { scope: '/SWEN661-BudgetWise/' });
    await waitFor(() => expect(useUiStore.getState().offlineReady).toBe(true));
    act(() => useUiStore.setState({ offlineReady: false }));

    // A first worker that finishes installing: offline-ready, not an update.
    const installing = worker('installing');
    registration.installing = installing;
    act(() => {
      registration.dispatchEvent(new Event('updatefound'));
      installing.state = 'installed';
      installing.dispatchEvent(new Event('statechange'));
    });
    expect(useUiStore.getState().offlineReady).toBe(true);
    expect(useUiStore.getState().applyUpdate).toBeUndefined();
  });

  test('a new version waiting is offered; taking it tells the worker to take over', async () => {
    setImportMetaEnv({ PROD: true });
    const waiting = worker();
    const { registration } = fakeServiceWorker({ controller: true, waiting });
    renderHook(() => useServiceWorker(), { wrapper: MemoryRouter });
    await waitFor(() => expect(useUiStore.getState().applyUpdate).toBeDefined());
    useUiStore.getState().applyUpdate!();
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });

    // One found later, while the app is open, too.
    const next = worker('installing');
    registration.installing = next;
    act(() => {
      registration.dispatchEvent(new Event('updatefound'));
      next.dispatchEvent(new Event('statechange')); // still installing: nothing yet
      next.state = 'installed';
      next.dispatchEvent(new Event('statechange'));
    });
    useUiStore.getState().applyUpdate!();
    expect(next.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
  });

  test('a clicked reminder (a message from the worker) opens its page; other messages are ignored', async () => {
    setImportMetaEnv({ PROD: true });
    const { container } = fakeServiceWorker({ controller: true });
    render(
      <MemoryRouter initialEntries={['/']}>
        <Probe />
        <Where />
      </MemoryRouter>,
    );
    act(() => {
      container.dispatchEvent(Object.assign(new Event('message'), { data: { type: 'OTHER' } }));
    });
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/$/);
    act(() => {
      container.dispatchEvent(Object.assign(new Event('message'), { data: { type: 'OPEN', path: '/notifications' } }));
    });
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/notifications'));
    function Probe() {
      useServiceWorker();
      return null;
    }
  });

  test('a browser that refuses the worker: the app carries on without it', async () => {
    setImportMetaEnv({ PROD: true });
    const { container } = fakeServiceWorker({ fail: true });
    const { unmount } = renderHook(() => useServiceWorker(), { wrapper: MemoryRouter });
    await waitFor(() => expect(container.register).toHaveBeenCalled());
    unmount();
  });
});

// ── The navigator on React Router ─────────────────────────────────────────────────────────────────

describe('the app navigator', () => {
  /** What the navigator hooks give, reported by the probe after each render. */
  const seen = {} as { nav: AppNavigator; section: string; step: number; page: { page: string; id?: string } };
  function Probe() {
    const current = { nav: useAppNavigator(), section: useCurrentSection(), step: useJourneyStep(), page: useCurrentPage() };
    useEffect(() => {
      Object.assign(seen, current);
    });
    return null;
  }
  const nav = new Proxy({} as AppNavigator, { get: (_, key: keyof AppNavigator) => seen.nav[key] });
  const open = () => {
    window.history.replaceState({ idx: 0 }, '', '/');
    render(<RouterProvider router={createBrowserRouter([{ path: '*', element: <Probe /> }])} />);
    markStageStart();
  };
  const at = () => window.location.pathname + window.location.search;
  const go = async (f: () => void) => {
    await act(async () => {
      f();
      await new Promise((r) => setTimeout(r, 0));
    });
  };

  test('targets (from notifications and search) and tools go to their pages', async () => {
    open();
    const cases: [() => void, string][] = [
      [() => nav.openTarget({ kind: 'bill', id: 'b 1' }), '/bill/b%201'],
      [() => nav.openTarget({ kind: 'budgetCategory', id: 'food' }), '/budget-category/food'],
      [() => nav.openTarget({ kind: 'goal' }), '/goals'],
      [() => nav.openTarget({ kind: 'transaction', id: 't1' }), '/transaction/t1'],
      [() => nav.openTarget({ kind: 'trend' }), '/trends'],
      [() => nav.openTarget({ kind: 'account' }), '/accounts'],
      [() => nav.openTarget({ kind: 'budgets' }), '/budgets'],
      [() => nav.openTarget({ kind: 'bills' }), '/bills'],
      [() => nav.openTool('recurring'), '/bills?view=recurring'],
      [() => nav.openTool('subscriptions'), '/bills?view=recurring'],
      [() => nav.openTool('savings-goals'), '/goals'],
      [() => nav.openTool('cash-flow'), '/cash-flow'],
      [() => nav.openTool('comparison'), '/comparison'],
      [() => nav.openTransactions({ category: 'food', search: 'cafe' }), '/transactions?category=food&q=cafe'],
      [() => nav.openTransactions(), '/transactions'],
      [() => nav.openSpendingCategory('food', 2), '/spending-category/food?range=2'],
      [() => nav.openBudgetCategory('food', '2026-10'), '/budget-category/food?period=2026-10'],
      [() => nav.openBudgetForm('food'), '/budget-form?id=food'],
      [() => nav.openBillForm(), '/bill-form'],
      [() => nav.openSection('settings'), '/settings'],
      [() => nav.openCreateAccount(), '/create-account'],
      [() => nav.openForgotPassword(), '/forgot-password'],
      [() => nav.openConnectBank(), '/connect-bank'],
      [() => nav.openStatements(), '/statements'],
      [() => nav.openExpectedIncomeForm(), '/expected-income-form'],
    ];
    for (const [action, path] of cases) {
      await go(action);
      expect(at()).toBe(path);
    }
  });

  test('which section, journey step and page the location is', async () => {
    open();
    await go(() => nav.openBill('rent'));
    expect([seen.section, seen.page]).toEqual(['bills', { page: 'bill', id: 'rent' }]);
    await go(() => nav.openConnectBank());
    expect(seen.step).toBe(3);
    await go(() => nav.openCreateAccount());
    expect(seen.step).toBe(1);
    expect(sectionOf('/no-such')).toBe('home');
    expect(sectionOf('/profile')).toBe('settings');
  });

  test('Back stays within the stage; a page opened right after Back waits for it', async () => {
    open();
    expect(nav.canGoBack()).toBe(false);
    await go(() => nav.back()); // nothing to go back to: Home, in place
    expect(at()).toBe('/');

    await go(() => nav.openBills());
    await go(() => nav.openBill('rent'));
    expect(nav.canGoBack()).toBe(true);
    // Close a page and open another at once (as Notifications does): the new page wins.
    await act(async () => {
      nav.back();
      nav.openNotifications();
      await new Promise((r) => setTimeout(r, 50));
    });
    await waitFor(() => expect(at()).toBe('/notifications'));
    await go(() => nav.back());
    await waitFor(() => expect(at()).toBe('/bills'));
    await go(() => nav.forward());
    await waitFor(() => expect(at()).toBe('/notifications'));
    // Switching the Bills tab replaces the entry instead of adding one.
    await go(() => nav.openBills('upcoming'));
    await go(() => nav.showBillsView('recurring'));
    await go(() => nav.back());
    await waitFor(() => expect(at()).toBe('/notifications'));
  });
});

test('the composition root builds the app’s services on the browser repositories', () => {
  const services = createDeviceServices();
  expect(services.auth).toBeDefined();
  expect(services.budgets).toBeDefined();
  expect(services.bankLink).toBeDefined();
  services.stop();
});
