import { useEffect, useRef } from 'react';
import { matchShortcut, type ShortcutCommand } from '../../../src/models/shortcuts';

const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/** Focus is somewhere typing goes (a text field), where only Ctrl/⌘ shortcuts apply. */
const isTyping = (el: Element | null) =>
  el instanceof HTMLElement && (el.isContentEditable || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit'].includes((el as HTMLInputElement).type)));

/**
 * The app's keyboard shortcuts (models/shortcuts.ts says which keys mean what). Each command goes
 * to [run]; [run] returns false to let the browser have the key after all. Off while a dialog is
 * open (it has its own keys) and when [enabled] is false.
 */
export function useKeyboardShortcuts(run: (command: ShortcutCommand) => boolean | void, { singleKey, enabled = true }: { singleKey: boolean; enabled?: boolean }) {
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  });
  useEffect(() => {
    if (!enabled) return undefined;
    const mac = isMac();
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || document.querySelector('dialog[open]')) return;
      const command = matchShortcut(e, { mac, typing: isTyping(document.activeElement), singleKey });
      if (!command) return;
      // Back / Forward are the browser's own on Alt + arrows: let it do them.
      if ((command.kind === 'back' || command.kind === 'forward') && e.altKey) return;
      if (latest.current(command) === false) return;
      e.preventDefault();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [singleKey, enabled]);
}
