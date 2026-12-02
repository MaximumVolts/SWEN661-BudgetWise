import type { MouseEvent, ReactNode } from 'react';
import { PATHS } from '../../navigation/paths';
import type { NavItem } from './navItems';
import { Icon } from '../../ui/Icon';

/**
 * A link to a section. It's a real link (open in a new tab, copy the address), but a plain click
 * goes through the shell controller like every other navigation.
 */
export function SectionLink({ item, current, onOpen, children, className, badge }: { item: NavItem; current: boolean; onOpen(): void; children?: ReactNode; className: string; badge?: number }) {
  const click = (e: MouseEvent) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // let the browser open a tab
    e.preventDefault();
    onOpen();
  };
  return (
    <a href={PATHS[item.section]} className={current ? `${className} is-current` : className} aria-current={current ? 'page' : undefined} onClick={click} title={item.label}>
      <span className="nav-icon">
        <Icon name={item.icon} />
        {!!badge && (
          <span className="badge" aria-hidden>
            {badge > 9 ? '9+' : badge}
          </span>
        )}
      </span>
      {children ?? <span className="nav-label">{item.label}</span>}
      {!!badge && <span className="visually-hidden">, {badge} new</span>}
    </a>
  );
}
