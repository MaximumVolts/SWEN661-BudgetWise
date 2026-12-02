import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'link';

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  variant?: Variant;
  icon?: IconName;
  /** Shows a spinner and blocks presses while an action runs. */
  busy?: boolean;
  /** Fills its row (forms on phones). */
  block?: boolean;
  children: ReactNode;
}

/**
 * The app's button. It's at least 48 px tall for touch and 36 px for a mouse (see --target in
 * styles/tokens.css), and while [busy] it stays focusable but announces that it's busy.
 */
export function Button({ variant = 'primary', icon, busy, block, className, disabled, children, type = 'button', ...rest }: ButtonProps) {
  const classes = ['btn', `btn--${variant}`, block && 'btn--block', className].filter(Boolean).join(' ');
  return (
    <button type={type} className={classes} disabled={disabled} aria-busy={busy || undefined} {...rest} onClick={busy ? undefined : rest.onClick}>
      {busy ? <span className="spinner" aria-hidden /> : icon && <Icon name={icon} size={20} />}
      <span>{children}</span>
    </button>
  );
}

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: IconName;
  /** What it does: its accessible name and tooltip. */
  label: string;
  /** A count shown on it (unread notifications). */
  badge?: number;
}

/** A button that's only an icon, with a tooltip and a name for screen readers. */
export function IconButton({ icon, label, badge, className, type = 'button', ...rest }: IconButtonProps) {
  const name = badge ? `${label}, ${badge} new` : label;
  return (
    <button type={type} className={className ? `icon-btn ${className}` : 'icon-btn'} aria-label={name} title={label} {...rest}>
      <Icon name={icon} />
      {!!badge && (
        <span className="badge" aria-hidden>
          {badge > 9 ? '9+' : badge}
        </span>
      )}
    </button>
  );
}
