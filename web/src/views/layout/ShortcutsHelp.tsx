import { keyLabels, keysFor, SHORTCUT_GROUPS } from '../../../../src/models/shortcuts';
import { Modal } from '../../ui/Modal';

const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/** The keyboard shortcuts list (? or Ctrl/⌘ + /). */
export function ShortcutsHelp({ onClose }: { onClose(): void }) {
  return (
    <Modal title="Keyboard shortcuts" onClose={onClose} kind="dialog" scrollLabel="Shortcuts list">
      <div className="shortcuts">
        {SHORTCUT_GROUPS.map((group) => (
          <section key={group.title} className="shortcuts__group" aria-label={group.title}>
            <h3 className="shortcuts__title">{group.title}</h3>
            <dl>
              {group.items.map((item) => (
                <div key={item.action} className="shortcuts__row">
                  <dt>{item.action}</dt>
                  <dd>
                    {keysFor(item, mac).map((combo, i) => (
                      <span key={i} className="shortcuts__combo">
                        {i > 0 && <span className="shortcuts__or">or</span>}
                        {keyLabels(combo, mac).map((k) => (
                          <kbd key={k}>{k}</kbd>
                        ))}
                      </span>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Modal>
  );
}
