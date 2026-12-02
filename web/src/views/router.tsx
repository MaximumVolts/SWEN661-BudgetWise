import { type ComponentType, useState } from 'react';
import { createBrowserRouter, Navigate, Outlet, type RouteObject, useLocation, useNavigate, useRouteError } from 'react-router';
import { type SessionStage, useSession } from '../../../src/state/SessionContext';
import { useBrowserIntegration } from '../hooks/useBrowserIntegration';
import { markStageStart } from '../navigation/appNavigator';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/page';
import { AppShell } from './layout/AppShell';
import { JourneyLayout } from './layout/JourneyLayout';

/**
 * The web app's routes (React Router). Each stage of the journey has its own routes, like the
 * phone app's Stack.Protected groups: a URL from another stage sends you to that stage's start.
 *
 * Pages are split by feature and loaded when first needed (code splitting); the service worker
 * caches every chunk, so they open offline too.
 */

/** Where each stage starts. */
const START: Record<SessionStage, string> = { signedOut: '/sign-in', setup: '/onboarding', app: '/' };

/** Shows the routes of [stage] only while the session is in it; otherwise goes to the current stage's start. */
function StageGuard({ stage }: { stage: SessionStage }) {
  const session = useSession();
  const location = useLocation();
  // Whether this stage's pages have been showing: leaving them (signing out) isn't a link to return to.
  // (Remembered from earlier renders the way React recommends: state, updated while rendering.)
  const [wasShowing, setWasShowing] = useState(session.stage === stage);
  if (session.stage === stage && !wasShowing) setWasShowing(true);
  if (session.stage === stage) return <StagePages />;
  // Opened a page in the app while signed out: go back to it once signed in.
  const returnTo = (location.state as { from?: string } | null)?.from;
  if (session.stage === 'app' && returnTo) return <Navigate to={returnTo} replace />;
  const from = stage === 'app' && session.stage === 'signedOut' && !wasShowing ? location.pathname + location.search : undefined;
  return <Navigate to={START[session.stage]} replace state={from && from !== '/' ? { from } : undefined} />;
}

/**
 * A stage's pages. When they first show, the navigator notes where the stage began, so Back stays
 * within it (it's read while pages render, hence during this first render, not in an effect).
 */
function StagePages() {
  useState(() => {
    markStageStart();
    return true;
  });
  return <Outlet />;
}

/** The app's root: browser integration (service worker, connection, install offer) for every page. */
function Root() {
  useBrowserIntegration();
  return <Outlet />;
}

/** A page module's export, loaded on first use. */
const page =
  <M,>(load: () => Promise<M>, pick: (m: M) => ComponentType) =>
  async () => ({ Component: pick(await load()) });

const auth = () => import('./pages/auth');
const home = () => import('./pages/home');
const transactions = () => import('./pages/transactions');
const spending = () => import('./pages/spending');
const budgets = () => import('./pages/budgets');
const bills = () => import('./pages/bills');
const tools = () => import('./pages/tools');
const comparison = () => import('./pages/comparison');
const account = () => import('./pages/account');

function NotFound() {
  const session = useSession();
  const navigate = useNavigate();
  return (
    <main className="page page--narrow route-error">
      <h1 className="page-header__title center">Page not found</h1>
      <EmptyState icon="explore-off" title="This page doesn’t exist" action={<Button onClick={() => void navigate(START[session.stage], { replace: true })}>Go to the start</Button>}>
        The link may be old, or mistyped.
      </EmptyState>
    </main>
  );
}

/** While the first page's code loads. */
function RouteLoading() {
  return (
    <div className="route-loading" role="status">
      <span className="spinner" aria-hidden />
      <span className="visually-hidden">Loading Pace…</span>
    </div>
  );
}

/** Anything a page throws while rendering: say so plainly, and offer a way back. */
function RouteError() {
  const error = useRouteError();
  const message = error instanceof Error ? error.message : 'Something went wrong.';
  return (
    <main className="page page--narrow route-error">
      <EmptyState icon="error-outline" title="Pace hit a problem" action={<Button onClick={() => location.assign(import.meta.env.BASE_URL)}>Reload Pace</Button>}>
        {message}
      </EmptyState>
    </main>
  );
}

export const routes: RouteObject[] = [
  {
    element: <Root />,
    errorElement: <RouteError />,
    hydrateFallbackElement: <RouteLoading />,
    children: [
      {
        element: <StageGuard stage="signedOut" />,
        children: [
          {
            element: <JourneyLayout />,
            children: [
              { path: 'sign-in', lazy: page(auth, (m) => m.SignInRoute) },
              { path: 'create-account', lazy: page(auth, (m) => m.CreateAccountRoute) },
              { path: 'forgot-password', lazy: page(auth, (m) => m.ForgotPasswordRoute) },
            ],
          },
        ],
      },
      {
        element: <StageGuard stage="setup" />,
        children: [
          {
            element: <JourneyLayout />,
            children: [
              { path: 'onboarding', lazy: page(auth, (m) => m.OnboardingRoute) },
              { path: 'connect-bank', lazy: page(auth, (m) => m.ConnectBankRoute) },
            ],
          },
        ],
      },
      {
        element: <StageGuard stage="app" />,
        children: [
          {
            element: <AppShell />,
            children: [
              { index: true, lazy: page(home, (m) => m.DashboardRoute) },
              { path: 'accounts', lazy: page(home, (m) => m.AccountsRoute) },
              { path: 'add-account', lazy: page(home, (m) => m.AddAccountRoute) },
              { path: 'transactions', lazy: page(transactions, (m) => m.TransactionsRoute) },
              { path: 'transaction/:id', lazy: page(transactions, (m) => m.TransactionDetailRoute) },
              { path: 'spending', lazy: page(spending, (m) => m.SpendingRoute) },
              { path: 'spending-category/:id', lazy: page(spending, (m) => m.SpendingCategoryRoute) },
              { path: 'budgets', lazy: page(budgets, (m) => m.BudgetsRoute) },
              { path: 'budget-category/:id', lazy: page(budgets, (m) => m.BudgetCategoryRoute) },
              { path: 'budget-form', lazy: page(budgets, (m) => m.BudgetFormRoute) },
              { path: 'manage-budgets', lazy: page(budgets, (m) => m.ManageBudgetsRoute) },
              { path: 'bills', lazy: page(bills, (m) => m.BillsRoute) },
              { path: 'bill/:id', lazy: page(bills, (m) => m.BillDetailRoute) },
              { path: 'bill-form', lazy: page(bills, (m) => m.BillFormRoute) },
              { path: 'goals', lazy: page(tools, (m) => m.GoalsRoute) },
              { path: 'goal-form', lazy: page(tools, (m) => m.GoalFormRoute) },
              { path: 'cash-flow', lazy: page(tools, (m) => m.CashFlowRoute) },
              { path: 'expected-income-form', lazy: page(tools, (m) => m.ExpectedIncomeFormRoute) },
              { path: 'trends', lazy: page(tools, (m) => m.TrendsRoute) },
              { path: 'comparison', lazy: page(comparison, (m) => m.ComparisonRoute) },
              { path: 'notifications', lazy: page(account, (m) => m.NotificationsRoute) },
              { path: 'settings', lazy: page(account, (m) => m.SettingsRoute) },
              { path: 'profile', lazy: page(account, (m) => m.ProfileRoute) },
              { path: 'statements', lazy: page(account, (m) => m.StatementsRoute) },
            ],
          },
        ],
      },
      { path: '*', element: <NotFound /> },
    ],
  },
];

/**
 * The site's base path (import.meta.env.BASE_URL, e.g. /SWEN661-BudgetWise/ on GitHub Pages): the
 * routes above, and every path the app navigates to, are under it.
 */
const BASENAME = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';

export const createRouter = () => createBrowserRouter(routes, { basename: BASENAME });
