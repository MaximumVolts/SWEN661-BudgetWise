import { createContext, type ReactNode, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type * as Shared from '../../../src/state/ShortcutsContext';

/**
 * Page keyboard shortcuts (Ctrl/⌘ + S, N, P): the web app's version of
 * src/state/ShortcutsContext.tsx. React Router shows one page at a time, so a page offers its
 * handlers while it's mounted (the shared version waits for a stack screen to be focused).
 */

type PageAction = Shared.PageAction;
type ShortcutRegistry = Shared.ShortcutRegistry;

export const createShortcutRegistry: typeof Shared.createShortcutRegistry = () => {
  const handlers: Record<PageAction, { fn: () => unknown }[]> = { save: [], new: [], print: [] };
  return {
    register(action, fn) {
      const entry = { fn };
      handlers[action].push(entry);
      return () => {
        const list = handlers[action];
        const i = list.lastIndexOf(entry);
        if (i >= 0) list.splice(i, 1);
      };
    },
    run(action) {
      const top = handlers[action].at(-1);
      if (!top) return false;
      void top.fn();
      return true;
    },
  };
};

const ShortcutsContext = createContext<ShortcutRegistry | null>(null);
const HelpContext = createContext<[boolean, (open: boolean) => void] | null>(null);

export const ShortcutsProvider: typeof Shared.ShortcutsProvider = ({ children }: { children: ReactNode }) => {
  const registry = useMemo(() => createShortcutRegistry(), []);
  const [helpOpen, setHelpOpen] = useState(false);
  const help = useMemo<[boolean, (open: boolean) => void]>(() => [helpOpen, setHelpOpen], [helpOpen]);
  return (
    <ShortcutsContext.Provider value={registry}>
      <HelpContext.Provider value={help}>{children}</HelpContext.Provider>
    </ShortcutsContext.Provider>
  );
};

export const useShortcutsHelp: typeof Shared.useShortcutsHelp = () => {
  const help = useContext(HelpContext);
  if (!help) throw new Error('useShortcutsHelp must be used inside <ShortcutsProvider>');
  return help;
};

export const usePageShortcuts: typeof Shared.usePageShortcuts = () => {
  const registry = useContext(ShortcutsContext);
  if (!registry) throw new Error('usePageShortcuts must be used inside <ShortcutsProvider>');
  return registry;
};

export const usePageShortcut: typeof Shared.usePageShortcut = (action, handler) => {
  const registry = useContext(ShortcutsContext);
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  const enabled = handler !== undefined;
  useEffect(() => {
    if (!registry || !enabled) return undefined;
    return registry.register(action, () => latest.current?.());
  }, [registry, action, enabled]);
};
