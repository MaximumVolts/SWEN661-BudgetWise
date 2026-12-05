// main.tsx, the web app's entry: Pace runs in one tab at a time (a Web Lock), because the database
// lives in the tab's memory and two tabs would overwrite each other's changes. In a file of its own:
// the app it starts can't be unmounted, so its router stays live until the file ends.
import { screen } from '@testing-library/react';
import { sandboxServices } from './support/app';

describe('main.tsx', () => {
  const start = async (locks?: { request: jest.Mock }) => {
    document.body.innerHTML = '<div id="root"></div>';
    if (locks) Object.defineProperty(navigator, 'locks', { value: locks, configurable: true });
    else delete (navigator as { locks?: unknown }).locks;
    const { services } = await sandboxServices({ linkBank: false });
    // A fresh set of modules, as on a page load: main.tsx runs again, and everything it loads later
    // (the lazy pages) comes from the same set. Its ServicesContext gets the test services.
    jest.resetModules();
    require('../../src/state/ServicesContext').setAppServices(services);
    require('../src/main');
  };
  // The app runs as in a browser (its own React, from the fresh modules), not inside act().
  const actEnvironment = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
  beforeEach(() => {
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = false;
  });
  afterEach(() => {
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    delete (navigator as { locks?: unknown }).locks;
    document.body.innerHTML = '';
  });

  test('takes the tab’s lock and starts the app', async () => {
    const request = jest.fn((_name: string, _opts: object, run: (lock: object | null) => unknown) => {
      void run({});
      return Promise.resolve();
    });
    await start({ request });
    expect(request).toHaveBeenCalledWith('pace-app', { ifAvailable: true }, expect.any(Function));
    expect(await screen.findByRole('heading', { level: 1 }, { timeout: 10000 })).toBeInTheDocument();
  });

  test('another tab has it: says Pace is open elsewhere, with a Reload button', async () => {
    const request = jest.fn((_name: string, _opts: object, run: (lock: object | null) => unknown) => {
      void run(null);
      return Promise.resolve();
    });
    await start({ request });
    expect(await screen.findByRole('heading', { name: 'Pace is open in another tab' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
  });

  test('a browser without Web Locks just starts the app', async () => {
    await start();
    expect(await screen.findByRole('heading', { level: 1 }, { timeout: 10000 })).toBeInTheDocument();
  });
});
