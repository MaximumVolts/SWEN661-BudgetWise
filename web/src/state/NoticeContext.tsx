import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { noticeTimeout } from '../../../src/services/settingsService';
import type * as Shared from '../../../src/state/NoticeContext';
import { Icon } from '../ui/Icon';
import { useDisplay } from './PreferencesContext';

type Notify = ReturnType<typeof Shared.useNotice>;

const NoticeContext = createContext<Notify | null>(null);

/**
 * Short messages at the top of the window (the web app's version of src/state/NoticeContext.tsx).
 * Read out politely (role="status"); each has a Close button; how long one stays is the settings
 * service's rule, and the time doesn't run while the pointer or focus is on it (WCAG 2.2.1).
 */
export const NoticeProvider: typeof Shared.NoticeProvider = ({ children }: { children: ReactNode }) => {
  const [notice, setNotice] = useState<{ text: string; id: number }>();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const count = useRef(0);
  const { preferences } = useDisplay();
  const timeout = noticeTimeout(preferences);
  const paused = hovered || focused;

  const notify = useCallback<Notify>((text) => setNotice({ text, id: ++count.current }), []);

  useEffect(() => {
    if (!notice || paused || timeout === undefined) return undefined;
    const timer = setTimeout(() => setNotice(undefined), timeout);
    return () => clearTimeout(timer);
  }, [notice, paused, timeout]);

  const close = () => {
    const hadFocus = focused;
    setNotice(undefined);
    setHovered(false);
    setFocused(false);
    // Closed from the keyboard: focus was on the Close button, now gone; put it on the page.
    if (hadFocus) document.getElementById('main')?.focus();
  };

  return (
    <NoticeContext.Provider value={notify}>
      {children}
      {/* The live region is always there, so the first message is announced too. */}
      <div className="notice-region" role="status" aria-live="polite">
        {notice && (
          <div key={notice.id} className="notice" onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}>
            <span className="notice__text">{notice.text}</span>
            <button
              type="button"
              className="notice__close"
              aria-label="Close message"
              title="Close message"
              onClick={close}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
            >
              <Icon name="close" size={20} />
            </button>
          </div>
        )}
      </div>
    </NoticeContext.Provider>
  );
};

export const useNotice: typeof Shared.useNotice = () => {
  const notify = useContext(NoticeContext);
  if (!notify) throw new Error('useNotice must be used inside <NoticeProvider>');
  return notify;
};
