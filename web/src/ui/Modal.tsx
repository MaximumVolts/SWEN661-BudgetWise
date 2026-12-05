import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef } from 'react';
import { IconButton } from './Button';

interface ModalProps {
  title: string;
  subtitle?: string;
  onClose(): void;
  children: ReactNode;
  /** Buttons along the bottom. */
  footer?: ReactNode;
  /**
   * 'sheet': slides up from the bottom on phones, centred on wider windows (choices);
   * 'dialog': always centred (questions); 'panel': a side panel on wide windows (Customize).
   */
  kind?: 'sheet' | 'dialog' | 'panel';
  /** The dialog is an alert (a destructive question). */
  alert?: boolean;
  /**
   * Long content with nothing to focus in it (a reference list): its body is a named, focusable
   * region, so keyboard users can scroll it with the arrow keys (WCAG 2.1.1).
   */
  scrollLabel?: string;
}

/**
 * The controls in [root] that Tab stops at, in order: focusable, enabled and shown, and of a radio
 * group only the chosen option (the arrow keys move within the group).
 */
const tabStops = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex]')].filter(
    (el) =>
      el.tabIndex >= 0 &&
      !el.hasAttribute('disabled') &&
      !el.closest('[inert]') &&
      (el.checkVisibility?.() ?? true) &&
      !(el instanceof HTMLInputElement && el.type === 'radio' && !el.checked && root.querySelector(`input[type=radio][name="${CSS.escape(el.name)}"]:checked`)),
  );

/**
 * Tab and Shift+Tab move through the dialog's controls and go round at the ends. The dialog moves
 * focus itself, so it's the same in every browser. A native modal dialog would otherwise let Tab
 * leave for the browser's own toolbar (the page behind is never reachable either way), and Safari's
 * Tab skips links unless its "Press Tab to highlight each item" setting is on.
 */
function wrapTab(e: KeyboardEvent<HTMLDialogElement>) {
  if (e.key !== 'Tab' || e.defaultPrevented || e.ctrlKey || e.metaKey) return;
  const stops = tabStops(e.currentTarget);
  if (stops.length === 0) return;
  e.preventDefault();
  const at = stops.indexOf(document.activeElement as HTMLElement);
  const next = at < 0 ? (e.shiftKey ? stops.length - 1 : 0) : (at + (e.shiftKey ? -1 : 1) + stops.length) % stops.length;
  stops[next].focus();
}

/**
 * A modal on the native <dialog> element: the rest of the page is inert, focus stays inside (Tab
 * goes round its controls), Esc closes it, and focus goes back where it was when it closes.
 * Clicking outside closes it too.
 */
export function Modal({ title, subtitle, onClose, children, footer, kind = 'dialog', alert, scrollLabel }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const latestClose = useRef(onClose);
  useEffect(() => {
    latestClose.current = onClose;
  });

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return undefined;
    const opener = document.activeElement as HTMLElement | null;
    dialog.showModal();
    return () => {
      dialog.close();
      // Back to whatever opened it, if it's still on the page.
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className={`modal modal--${kind}`}
      aria-labelledby={titleId}
      role={alert ? 'alertdialog' : undefined}
      onCancel={(e) => {
        e.preventDefault(); // React decides when it closes
        latestClose.current();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) latestClose.current(); // the backdrop
      }}
      onKeyDown={wrapTab}
    >
      <div className="modal__surface">
        <div className="modal__head">
          <div>
            <h2 id={titleId} className="modal__title">
              {title}
            </h2>
            {subtitle && <p className="modal__subtitle">{subtitle}</p>}
          </div>
          <IconButton icon="close" label="Close" onClick={() => latestClose.current()} />
        </div>
        <div className="modal__body" {...(scrollLabel ? { tabIndex: 0, role: 'region', 'aria-label': scrollLabel } : {})}>
          {children}
        </div>
        {footer && <div className="modal__footer">{footer}</div>}
      </div>
    </dialog>
  );
}
