import { useCallback, useSyncExternalStore } from 'react';

/** Whether the CSS media [query] matches now, updated as it changes (window resized, settings changed). */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches, () => false);
}

/** The layout breakpoints, the same as in styles/tokens.css. */
export const BREAKPOINTS = {
  /** Tablets and up: the navigation rail replaces the bottom bar. */
  tablet: '(min-width: 768px)',
  /** Desktops: the full sidebar, the top bar's search, two-column pages. */
  desktop: '(min-width: 1024px)',
} as const;

/** Which layout the window has: 'phone' (< 768 px), 'tablet' (768–1023) or 'desktop' (≥ 1024). */
export function useLayout(): 'phone' | 'tablet' | 'desktop' {
  const tablet = useMediaQuery(BREAKPOINTS.tablet);
  const desktop = useMediaQuery(BREAKPOINTS.desktop);
  return desktop ? 'desktop' : tablet ? 'tablet' : 'phone';
}
