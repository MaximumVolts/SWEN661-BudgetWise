import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react';
import type * as Shared from '../../../src/state/DialogContext';
import { Button } from '../ui/Button';
import { Icon, type IconName } from '../ui/Icon';
import { Modal } from '../ui/Modal';

type Dialogs = ReturnType<typeof Shared.useDialogs>;
type ChoiceOption = Shared.ChoiceOption;

type Open =
  | { kind: 'confirm'; title: string; message: string; action: string; done: (v: boolean) => void }
  | { kind: 'choose'; title: string; subtitle?: string; options: ChoiceOption[]; selectedId?: string; done: (v?: string) => void }
  | { kind: 'prompt'; title: string; label: string; initial?: string; action: string; done: (v?: string) => void };

const DialogContext = createContext<Dialogs | null>(null);

/**
 * Confirmations, pickers and short text prompts (the web app's version of
 * src/state/DialogContext.tsx). Controllers await them the same way on every platform.
 */
export const DialogProvider: typeof Shared.DialogProvider = ({ children }: { children: ReactNode }) => {
  const [open, setOpen] = useState<Open>();

  const confirm = useCallback<Dialogs['confirm']>((o) => new Promise((done) => setOpen({ kind: 'confirm', ...o, done })), []);
  const choose = useCallback<Dialogs['choose']>((o) => new Promise((done) => setOpen({ kind: 'choose', ...o, done })), []);
  const promptText = useCallback<Dialogs['promptText']>((o) => new Promise((done) => setOpen({ kind: 'prompt', ...o, done })), []);
  const value = useMemo(() => ({ confirm, choose, promptText }), [confirm, choose, promptText]);

  const close = (result?: unknown) => {
    if (!open) return;
    setOpen(undefined);
    if (open.kind === 'confirm') open.done(result === true);
    else open.done(result as string | undefined);
  };

  return (
    <DialogContext.Provider value={value}>
      {children}
      {open?.kind === 'confirm' && (
        <Modal
          title={open.title}
          onClose={() => close(false)}
          alert
          footer={
            <>
              <Button variant="ghost" onClick={() => close(false)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={() => close(true)}>
                {open.action}
              </Button>
            </>
          }
        >
          <p className="modal__message">{open.message}</p>
        </Modal>
      )}
      {open?.kind === 'choose' && <ChoiceSheet open={open} onDone={close} />}
      {open?.kind === 'prompt' && <PromptDialog open={open} onDone={close} />}
    </DialogContext.Provider>
  );
};

/** A list of choices; the current one is marked and has focus first. */
function ChoiceSheet({ open, onDone }: { open: Extract<Open, { kind: 'choose' }>; onDone(id?: string): void }) {
  return (
    <Modal title={open.title} subtitle={open.subtitle} onClose={() => onDone(undefined)} kind="sheet">
      <ul className="choices" aria-label={open.title}>
        {open.options.map((o) => {
          const selected = o.id === open.selectedId;
          return (
            <li key={o.id}>
              <button
                type="button"
                className={['choice', selected && 'is-selected', o.destructive && 'choice--destructive'].filter(Boolean).join(' ')}
                aria-current={selected || undefined}
                autoFocus={selected}
                onClick={() => onDone(o.id)}
              >
                {o.icon && <Icon name={o.icon as IconName} size={22} />}
                <span className="choice__label">{o.label}</span>
                {selected && <Icon name="check" size={22} label="Selected" />}
              </button>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}

/** Asks for a line of text (a note, an amount). Enter saves. */
function PromptDialog({ open, onDone }: { open: Extract<Open, { kind: 'prompt' }>; onDone(text?: string): void }) {
  const [text, setText] = useState(open.initial ?? '');
  const formId = `prompt-${open.title.replace(/\W+/g, '-')}`;
  return (
    <Modal
      title={open.title}
      onClose={() => onDone(undefined)}
      footer={
        <>
          <Button variant="ghost" onClick={() => onDone(undefined)}>
            Cancel
          </Button>
          <Button type="submit" form={formId}>
            {open.action}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        onSubmit={(e) => {
          e.preventDefault();
          onDone(text);
        }}
      >
        <label className="field">
          <span className="field__label">{open.label}</span>
          <span className="field__box">
            <input className="field__input" value={text} onChange={(e) => setText(e.target.value)} autoFocus inputMode={/amount/i.test(open.label) ? 'decimal' : undefined} />
          </span>
        </label>
      </form>
    </Modal>
  );
}

export const useDialogs: typeof Shared.useDialogs = () => {
  const dialogs = useContext(DialogContext);
  if (!dialogs) throw new Error('useDialogs must be used inside <DialogProvider>');
  return dialogs;
};
