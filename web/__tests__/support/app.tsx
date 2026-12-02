// Opens the real web app (App: providers, React Router, every page) in jsdom on test services: the
// app's real services on an in-process SQLite database, with Plaid's sandbox replayed (the same
// harness as the Expo tests, __tests__/support/sandbox.ts).
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type SandboxApp, sandboxServices } from '../../../__tests__/support/sandbox';
import { setAppServices } from '../../../src/state/ServicesContext';
import { App } from '../../src/App';

export { SANDBOX_TODAY, TEST_BUDGETS, type SandboxApp, sandboxServices } from '../../../__tests__/support/sandbox';

/**
 * The app's own routes, inside one more layout that notes which path React has rendered. React
 * Router changes the address first and renders the new page as a transition just after, so tests
 * wait for the two to agree (pageReady) before acting on a page.
 */
jest.mock('../../src/views/router', () => {
  const actual = jest.requireActual('../../src/views/router');
  const { createBrowserRouter, Outlet, useLocation } = jest.requireActual('react-router');
  const { createElement, useLayoutEffect } = jest.requireActual('react');
  function RenderedPath() {
    const { pathname, search } = useLocation();
    useLayoutEffect(() => {
      globalThis.document.documentElement.dataset.renderedPath = pathname + search;
    });
    return createElement(Outlet);
  }
  return { ...actual, createRouter: () => createBrowserRouter([{ element: createElement(RenderedPath), children: actual.routes }]) };
});

/** The route in the address bar (with the query). */
export const route = () => window.location.pathname + window.location.search;

/**
 * Renders the app at [url] on [app]'s services (default: Ada signed in, the sandbox bank linked)
 * and waits for the page's heading. Returns the services and a user-event `user` to act with.
 */
export async function renderApp(url = '/', app?: SandboxApp) {
  const opened = app ?? (await sandboxServices());
  setAppServices(opened.services);
  window.history.replaceState(null, '', url);
  const user = userEvent.setup();
  const view = render(<App />);
  await pageReady();
  return { ...view, app: opened, user };
}

/**
 * Waits for the page in the address bar to be the one on screen, with its content: its h1, and no
 * loading spinners. (Otherwise the old page's heading could pass for the new one's.)
 */
export async function pageReady() {
  await waitFor(() => expect(document.documentElement.dataset.renderedPath).toBe(route()), { timeout: 10000 });
  await screen.findByRole('heading', { level: 1 }, { timeout: 10000 });
  await waitFor(() => expect(document.querySelector('.route-loading, .async-loading, [aria-busy="true"]')).toBeNull(), { timeout: 10000 });
}

/** Moves the app to [url] the way a link does (React Router listens to popstate). */
export async function navigate(url: string) {
  await act(async () => {
    window.history.pushState({ idx: (window.history.state?.idx ?? 0) + 1 }, '', url);
    window.dispatchEvent(new PopStateEvent('popstate', { state: window.history.state }));
  });
  await pageReady();
}

/** The page's h1 text. */
export const heading = () => screen.getByRole('heading', { level: 1 }).textContent;
