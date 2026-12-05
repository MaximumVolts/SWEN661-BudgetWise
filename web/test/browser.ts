// Test controls over the browser stand-ins in web/test/environment.ts.
import { act } from '@testing-library/react';
import type { ViewportState } from './environment';

const g = globalThis as unknown as {
  __PACE_VIEWPORT__: ViewportState;
  __PACE_MEDIA_CHANGED__: () => void;
  __PACE_IMPORT_META__: { env: Record<string, unknown> };
};

/** The window's width (the layout's breakpoints) and pointer: [coarse] is a touchscreen. */
export function setViewport(width: number, { coarse = false, reducedMotion = false } = {}) {
  Object.assign(g.__PACE_VIEWPORT__, { width, coarse, reducedMotion });
  act(() => g.__PACE_MEDIA_CHANGED__());
}

/** Phone (375 px, touch), tablet (768 px) and desktop (1440 px), as in the responsive checks. */
export const VIEWPORTS = {
  phone: () => setViewport(375, { coarse: true }),
  tablet: () => setViewport(768),
  desktop: () => setViewport(1440),
};

/** Vite's import.meta.env for modules loaded after this (use with jest.isolateModules). */
export function setImportMetaEnv(env: Record<string, unknown>) {
  g.__PACE_IMPORT_META__ = { env: { BASE_URL: '/', MODE: 'test', DEV: true, PROD: false, SSR: false, ...env } };
}

/** Back to the defaults: desktop, mouse, Vite's development env, the site's root URL. */
export function resetBrowser() {
  Object.assign(g.__PACE_VIEWPORT__, { width: 1440, coarse: false, reducedMotion: false });
  g.__PACE_MEDIA_CHANGED__();
  setImportMetaEnv({});
  window.history.replaceState(null, '', '/');
}
