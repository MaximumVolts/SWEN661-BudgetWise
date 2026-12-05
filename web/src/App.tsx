import { useEffect, useState } from 'react';
import { RouterProvider } from 'react-router';
import { appServices } from '../../src/state/ServicesContext';
import { AppProviders } from './state/AppProviders';
import { useDisplay } from './state/PreferencesContext';
import { createRouter } from './views/router';

/**
 * The user's palette (high contrast, colorblind) as CSS variables on the page, and whether things
 * may animate; every style reads them, so a setting restyles the whole app at once.
 */
function ThemeVariables() {
  const { colors, motion, preferences } = useDisplay();
  useEffect(() => {
    const root = document.documentElement;
    for (const [name, value] of Object.entries(colors)) root.style.setProperty(`--c-${name}`, value);
    root.dataset.motion = motion.animate ? 'on' : 'off';
    root.dataset.contrast = preferences.highContrast ? 'high' : 'standard';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', colors.navPill);
  }, [colors, motion.animate, preferences.highContrast]);
  return null;
}

export function App() {
  const [router] = useState(createRouter);
  return (
    <AppProviders services={appServices()}>
      <ThemeVariables />
      <RouterProvider router={router} />
    </AppProviders>
  );
}
