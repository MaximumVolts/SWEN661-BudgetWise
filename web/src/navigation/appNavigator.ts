import { useMemo } from 'react';
import { type NavigateOptions, type To, useLocation, useNavigate } from 'react-router';
import type { AppSection, JourneyStep } from '../../../src/models/navigation';
import type * as Shared from '../../../src/navigation/appNavigator';
import { PATHS, sectionOf } from './paths';

/**
 * The app's navigator on React Router (the web app's version of src/navigation/appNavigator.ts,
 * swapped in by web/vite.config.ts). Controllers call these methods; only this file and paths.ts
 * know the URLs.
 */

/** React Router keeps the position in the browser's history in history.state.idx. */
const historyIndex = () => (window.history.state as { idx?: number } | null)?.idx ?? 0;

/**
 * Where the current stage of the journey (signed out / setup / the app) began in the history.
 * Back never goes below it: like the phone app's protected stacks, signing in leaves the sign-in
 * pages behind. Set by the router when a stage's pages first show.
 */
let stageStart = 0;
export const markStageStart = () => {
  stageStart = historyIndex();
};

/**
 * A Back that's still happening. Going back is asynchronous in a browser, so a page opened right
 * after it (Notifications: close, then open what the notification is about) waits for it, or the
 * Back would undo the new page instead.
 */
let pendingBack: Promise<void> | undefined;

export const useAppNavigator: typeof Shared.useAppNavigator = () => {
  const navigate = useNavigate();
  return useMemo(() => {
    const go = (to: To, options?: NavigateOptions) => {
      if (pendingBack) void pendingBack.then(() => navigate(to, options));
      else void navigate(to, options);
    };
    const withParams = (path: string, params: Record<string, string | undefined>) => {
      const query = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => !!e[1])).toString();
      return query ? `${path}?${query}` : path;
    };

    const nav: Shared.AppNavigator = {
      back: () => {
        if (historyIndex() <= stageStart) return go(PATHS.home, { replace: true });
        pendingBack = new Promise<void>((resolve) => {
          const done = () => {
            pendingBack = undefined;
            resolve();
          };
          addEventListener('popstate', () => setTimeout(done, 0), { once: true });
          setTimeout(done, 500); // never wait for ever
        });
        void navigate(-1);
      },
      canGoBack: () => historyIndex() > stageStart,
      forward: () => void navigate(1),
      openSection: (section) => go(PATHS[section]),
      openComparison: () => go(PATHS.comparison),

      openCreateAccount: () => go('/create-account'),
      openForgotPassword: () => go('/forgot-password'),
      openConnectBank: () => go('/connect-bank'),

      openTransactions: (filter) => go(withParams(PATHS.transactions, { category: filter?.category, q: filter?.search })),
      openBudgets: () => go(PATHS.budgets),
      openBills: (view) => go(withParams(PATHS.bills, { view })),
      // Switching tabs replaces the entry, so Back leaves Bills instead of flipping tabs.
      showBillsView: (view) => go(withParams(PATHS.bills, { view }), { replace: true }),

      openTransaction: (id) => go(`/transaction/${encodeURIComponent(id)}`),
      openSpendingCategory: (id, rangeIndex) => go(withParams(`/spending-category/${encodeURIComponent(id)}`, { range: String(rangeIndex) })),
      openBudgetCategory: (id, periodId) => go(withParams(`/budget-category/${encodeURIComponent(id)}`, { period: periodId })),
      openBudgetForm: (categoryId) => go(withParams('/budget-form', { id: categoryId })),
      openManageBudgets: () => go('/manage-budgets'),
      openBill: (id) => go(`/bill/${encodeURIComponent(id)}`),
      openBillForm: (id) => go(withParams('/bill-form', { id })),
      openAccounts: () => go('/accounts'),
      openAddAccount: () => go('/add-account'),
      openNotifications: () => go(PATHS.notifications),
      openGoals: () => go(PATHS.goals),
      openGoalForm: () => go('/goal-form'),
      openCashFlow: () => go(PATHS.cashFlow),
      openExpectedIncomeForm: () => go('/expected-income-form'),
      openTrends: () => go(PATHS.trends),
      openSettings: () => go(PATHS.settings),
      openProfile: () => go('/profile'),
      openStatements: () => go('/statements'),

      openTool: (toolId) => {
        switch (toolId) {
          case 'recurring':
          case 'subscriptions':
            return nav.openBills('recurring');
          case 'savings-goals':
            return nav.openGoals();
          case 'cash-flow':
            return nav.openCashFlow();
          case 'comparison':
            return nav.openComparison();
        }
      },
      openTarget: (t) => {
        switch (t.kind) {
          case 'bill':
            return nav.openBill(t.id!);
          case 'budgetCategory':
            return nav.openBudgetCategory(t.id!);
          case 'goal':
            return nav.openGoals();
          case 'transaction':
            return nav.openTransaction(t.id!);
          case 'trend':
            return nav.openTrends();
          case 'account':
            return nav.openAccounts();
          case 'budgets':
            return nav.openBudgets();
          case 'bills':
            return nav.openBills();
        }
      },
    };
    return nav;
  }, [navigate]);
};

const segments = (pathname: string) => pathname.split('/').filter(Boolean).map(decodeURIComponent);

/** The section the page on screen belongs to (Home for anything unknown). */
export const useCurrentSection: typeof Shared.useCurrentSection = (): AppSection => sectionOf(useLocation().pathname);

/** The sign-up journey's step the page on screen is part of. */
export const useJourneyStep: typeof Shared.useJourneyStep = (): JourneyStep => {
  const page = segments(useLocation().pathname)[0] ?? '';
  return page === 'onboarding' ? 2 : page === 'connect-bank' ? 3 : 1;
};

/** The page on screen: its path's first segment ('' = Home) and the id in it, if any. */
export const useCurrentPage: typeof Shared.useCurrentPage = () => {
  const [page = '', id] = segments(useLocation().pathname);
  return { page, id };
};
