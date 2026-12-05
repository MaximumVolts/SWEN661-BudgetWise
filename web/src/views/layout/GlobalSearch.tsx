import { forwardRef, type KeyboardEvent, useId, useState } from 'react';
import type { ShellController } from '../../../../src/controllers/shellController';
import { Icon, type IconName } from '../../ui/Icon';

interface Result {
  key: string;
  label: string;
  icon: IconName;
  run(): void;
}

/**
 * The top bar's search (Ctrl/⌘ + K): searches transactions, and offers pages to jump to as you
 * type. An ARIA combobox: ↑ ↓ choose a result, Enter opens it, Esc clears and leaves.
 */
export const GlobalSearch = forwardRef<HTMLInputElement, { shell: ShellController }>(function GlobalSearch({ shell }, ref) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();
  const query = text.trim();

  const results: Result[] = [
    ...(query ? [{ key: 'search', label: `Search transactions for “${query}”`, icon: 'search' as IconName, run: () => shell.search(query) }] : []),
    ...shell.destinations(text).map((d) => ({ key: d.id, label: `Go to ${d.label}`, icon: 'arrow-forward' as IconName, run: () => shell.openDestination(d.id) })),
  ];

  const finish = (r: Result) => {
    r.run();
    setText('');
    setOpen(false);
    setActive(-1);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => (results.length ? (i + step + results.length) % results.length : -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = results[active] ?? results[0];
      if (chosen) finish(chosen);
    } else if (e.key === 'Escape') {
      setText('');
      setOpen(false);
      setActive(-1);
      (e.target as HTMLInputElement).blur();
    }
  };

  const expanded = open && results.length > 0;
  return (
    <div className="search" role="search" aria-label="Pace">
      <Icon name="search" className="search__icon" />
      <input
        ref={ref}
        id="global-search"
        type="search"
        className="search__input"
        placeholder="Search or jump to…"
        aria-label="Search transactions or go to a page"
        role="combobox"
        aria-expanded={expanded}
        aria-controls={expanded ? listId : undefined}
        aria-autocomplete="list"
        aria-activedescendant={expanded && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      <kbd className="search__kbd" aria-hidden>
        Ctrl K
      </kbd>
      {expanded && (
        <ul id={listId} role="listbox" className="search__results" aria-label="Search results">
          {results.map((r, i) => (
            <li
              key={r.key}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={i === active ? 'search__result is-active' : 'search__result'}
              // Before the input's blur closes the list.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => finish(r)}
            >
              <Icon name={r.icon} size={20} />
              {r.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});
