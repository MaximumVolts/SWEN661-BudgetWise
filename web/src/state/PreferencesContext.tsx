import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_PREFERENCES, samePreferences, type UserPreferences } from '../../../src/models/userPreferences';
import { motionFor } from '../../../src/services/settingsService';
import type * as Shared from '../../../src/state/PreferencesContext';
import { useServices } from '../../../src/state/ServicesContext';
import { paletteFor, typeScale } from '../../../src/ui/theme';
import { useMediaQuery } from '../hooks/useMediaQuery';

type Display = ReturnType<typeof Shared.useDisplay>;

const PreferencesContext = createContext<Display | null>(null);

/**
 * The signed-in user's display preferences, app-wide (the web app's version of
 * src/state/PreferencesContext.tsx). The palette also becomes CSS variables (see ThemeVariables),
 * so toggling high contrast or colorblind mode restyles every page at once.
 */
export const PreferencesProvider: typeof Shared.PreferencesProvider = ({ children }: { children: ReactNode }) => {
  const { settings } = useServices();
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const systemReducesMotion = useMediaQuery('(prefers-reduced-motion: reduce)');

  useEffect(() => {
    let live = true;
    const apply = (p: UserPreferences) => live && setPreferences((old) => (samePreferences(old, p) ? old : p));
    settings.preferences().then(apply, () => {});
    const off = settings.preferenceChanges.subscribe(apply);
    return () => {
      live = false;
      off();
    };
  }, [settings]);

  const value = useMemo(() => {
    const colors = paletteFor(preferences);
    // Pages never slide in the browser: only dialogs and small transitions animate.
    return { preferences, colors, type: typeScale(colors), colorblind: preferences.colorblindMode, motion: motionFor(preferences, systemReducesMotion, false) };
  }, [preferences, systemReducesMotion]);
  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
};

export const useDisplay: typeof Shared.useDisplay = () => {
  const display = useContext(PreferencesContext);
  if (!display) throw new Error('useDisplay must be used inside <PreferencesProvider>');
  return display;
};
