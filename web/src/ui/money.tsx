import { BUDGET_STATUS_LABEL, type BudgetStatus } from '../../../src/models/budget';
import { formatMoney, signedMoney } from '../../../src/models/money';
import { useDisplay } from '../state/PreferencesContext';
import { Icon, type IconName } from './Icon';

/**
 * Money and status: how amounts, progress and budget statuses look. Formatting comes from
 * models/money (the same text the services use).
 */

/** An amount. [signed]: always shows + or −, money in is green-olive. */
export function Amount({ value, signed, decimals = 2, className }: { value: number; signed?: boolean; decimals?: number; className?: string }) {
  const tone = signed && value > 0 ? ' amount--in' : '';
  return <span className={`amount${tone}${className ? ` ${className}` : ''}`}>{signed ? signedMoney(value, decimals) : formatMoney(value, decimals)}</span>;
}

/** A change in percent: "▲ 12%" / "▼ 4%" (the arrow carries the meaning, not only the color). */
export function Change({ percent, upIsBad = true }: { percent?: number; upIsBad?: boolean }) {
  if (percent === undefined) return <span className="change">No change</span>;
  const up = percent > 0;
  const bad = up === upIsBad && percent !== 0;
  const words = percent === 0 ? 'No change' : `${up ? 'Up' : 'Down'} ${Math.abs(percent).toFixed(0)}%`;
  return (
    <span className={bad ? 'change change--bad' : 'change change--good'} aria-label={words}>
      <Icon name={percent === 0 ? 'remove' : up ? 'arrow-upward' : 'arrow-downward'} size={16} />
      {Math.abs(percent).toFixed(0)}%
    </span>
  );
}

/** A progress bar (budgets, goals). [status] colors it; colorblind mode adds a stripe pattern. */
export function ProgressBar({ value, status, label }: { value: number; status?: BudgetStatus; label: string }) {
  const { colorblind } = useDisplay();
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div className="progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
      <div className={['progress__bar', status && `progress__bar--${status}`, colorblind && status === 'over' && 'progress__bar--pattern'].filter(Boolean).join(' ')} style={{ width: `${percent}%` }} />
    </div>
  );
}

const STATUS_ICON: Record<BudgetStatus, IconName> = { onTrack: 'check-circle', nearLimit: 'error-outline', over: 'warning' };

/** A budget's status as a label; colorblind mode adds a shape for each status. */
export function StatusBadge({ status }: { status: BudgetStatus }) {
  const { colorblind } = useDisplay();
  return (
    <span className={`status status--${status}`}>
      {colorblind && <Icon name={STATUS_ICON[status]} size={14} />}
      {BUDGET_STATUS_LABEL[status]}
    </span>
  );
}
