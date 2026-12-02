import { type ReactNode, useEffect, useId, useRef } from 'react';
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
}

/**
 * A modal on the native <dialog> element: the rest of the page is inert, focus stays inside, Esc
 * closes it, and focus goes back where it was when it closes. Clicking outside closes it too.
 */
export function Modal({ title, subtitle, onClose, children, footer, kind = 'dialog', alert }: ModalProps) {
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
        <div className="modal__body">{children}</div>
        {footer && <div className="modal__footer">{footer}</div>}
      </div>
    </dialog>
  );
}
