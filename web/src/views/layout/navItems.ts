import type { AppSection } from '../../../../src/models/navigation';
import type { IconName } from '../../ui/Icon';

export interface NavItem {
  section: AppSection;
  label: string;
  /** Shorter name for the phone's bottom bar and the tablet rail. */
  short: string;
  icon: IconName;
}

/** The five main sections: the phone's bottom bar, the top of the sidebar. Same icons as the phone app. */
export const MAIN_NAV: NavItem[] = [
  { section: 'home', label: 'Home', short: 'Home', icon: 'home' },
  { section: 'transactions', label: 'Transactions', short: 'Activity', icon: 'receipt-long' },
  { section: 'spending', label: 'Spending', short: 'Spending', icon: 'data-usage' },
  { section: 'budgets', label: 'Budgets', short: 'Budgets', icon: 'account-balance-wallet' },
  { section: 'bills', label: 'Bills', short: 'Bills', icon: 'calendar-today' },
];

/** Tools, as in the desktop app's sidebar. */
export const TOOL_NAV: NavItem[] = [
  { section: 'comparison', label: 'Monthly Comparison', short: 'Compare', icon: 'compare-arrows' },
  { section: 'goals', label: 'Savings goals', short: 'Goals', icon: 'savings' },
  { section: 'cashFlow', label: 'Cash flow', short: 'Cash flow', icon: 'trending-up' },
  { section: 'trends', label: 'Trends', short: 'Trends', icon: 'insights' },
];

export const ACCOUNT_NAV: NavItem[] = [
  { section: 'notifications', label: 'Notifications', short: 'Alerts', icon: 'notifications-none' },
  { section: 'settings', label: 'Settings', short: 'Settings', icon: 'settings' },
];
