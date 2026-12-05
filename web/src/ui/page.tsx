import type { ReactNode } from 'react';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { IconButton } from './Button';
import { Icon, type IconName, IconTile } from './Icon';

/**
 * A page's heading row: Back (when the page has somewhere to go back to), the title (the page's
 * one h1, also the browser tab's title) and its actions. On phones it sticks to the top.
 */
export function PageHeader({ title, subtitle, onBack, actions, eyebrow }: { title: string; subtitle?: ReactNode; onBack?: () => void; actions?: ReactNode; eyebrow?: string }) {
  useDocumentTitle(title);
  return (
    <header className="page-header">
      {onBack && <IconButton icon="arrow-back" label="Back" onClick={onBack} className="page-header__back" />}
      <div className="page-header__titles">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="page-header__title">{title}</h1>
        {subtitle && <p className="page-header__subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="page-header__actions">{actions}</div>}
    </header>
  );
}

/** A page's content area, with the width it should have. */
export function Page({ children, width = 'normal', label }: { children: ReactNode; width?: 'narrow' | 'normal' | 'wide'; label?: string }) {
  return (
    <div className={`page page--${width}`} aria-label={label}>
      {children}
    </div>
  );
}

/** A titled part of a page, with an optional action ("See all"). */
export function Section({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={className ? `section ${className}` : 'section'} aria-label={title}>
      <div className="section__head">
        <h2 className="section__title">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Card({ children, className, tone }: { children: ReactNode; className?: string; tone?: 'lime' | 'dark' | 'panel' | 'alert' }) {
  return <div className={['card', tone && `card--${tone}`, className].filter(Boolean).join(' ')}>{children}</div>;
}

interface ListRowProps {
  iconKey?: string;
  icon?: IconName;
  highlight?: boolean;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Shown at the end of the row (an amount, a status). */
  trailing?: ReactNode;
  /** Makes the whole row a button. */
  onClick?: () => void;
  /** The row's accessible name when it's a button (defaults to its text). */
  label?: string;
  /** A chevron, for rows that open a page. */
  chevron?: boolean;
}

/** One row of a list: an icon, a title and subtitle, and something at the end. */
export function ListRow({ iconKey, icon, highlight, title, subtitle, trailing, onClick, label, chevron }: ListRowProps) {
  const content = (
    <>
      {iconKey !== undefined ? (
        <IconTile iconKey={iconKey} highlight={highlight} />
      ) : (
        icon && (
          <span className={highlight ? 'icon-tile icon-tile--highlight' : 'icon-tile'}>
            <Icon name={icon} size={20} />
          </span>
        )
      )}
      <span className="list-row__text">
        <span className="list-row__title">{title}</span>
        {subtitle && <span className="list-row__subtitle">{subtitle}</span>}
      </span>
      {trailing !== undefined && <span className="list-row__trailing">{trailing}</span>}
      {chevron && <Icon name="chevron-right" className="list-row__chevron" />}
    </>
  );
  return (
    <li className="list-row">
      {onClick ? (
        <button type="button" className="list-row__inner list-row__inner--button" onClick={onClick} aria-label={label}>
          {content}
        </button>
      ) : (
        <div className="list-row__inner">{content}</div>
      )}
    </li>
  );
}

export function List({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <ul className="list" aria-label={label}>
      {children}
    </ul>
  );
}

/** Shown when there's nothing to list. */
export function EmptyState({ icon = 'inbox', title, children, action }: { icon?: IconName; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <Icon name={icon} size={40} />
      <p className="empty__title">{title}</p>
      {children && <p className="empty__body">{children}</p>}
      {action}
    </div>
  );
}

/** A labelled number on a summary card ("Spent", "$420.00"). */
export function Stat({ label, value, detail, tone }: { label: string; value: ReactNode; detail?: ReactNode; tone?: 'good' | 'bad' }) {
  return (
    <div className={tone ? `stat stat--${tone}` : 'stat'}>
      <span className="stat__label">{label}</span>
      <span className="stat__value">{value}</span>
      {detail && <span className="stat__detail">{detail}</span>}
    </div>
  );
}
