import type { AppSection } from '../../../src/models/navigation';

/** Each main section's URL. */
export const PATHS: Record<AppSection, string> = {
  home: '/',
  transactions: '/transactions',
  spending: '/spending',
  budgets: '/budgets',
  bills: '/bills',
  comparison: '/comparison',
  goals: '/goals',
  cashFlow: '/cash-flow',
  trends: '/trends',
  notifications: '/notifications',
  settings: '/settings',
};

/** Which section each page belongs to, by its path's first segment ('' = Home). */
const SECTION_OF: Record<string, AppSection> = {
  '': 'home',
  accounts: 'home',
  'add-account': 'home',
  transactions: 'transactions',
  transaction: 'transactions',
  spending: 'spending',
  'spending-category': 'spending',
  budgets: 'budgets',
  'budget-category': 'budgets',
  'budget-form': 'budgets',
  'manage-budgets': 'budgets',
  bills: 'bills',
  bill: 'bills',
  'bill-form': 'bills',
  comparison: 'comparison',
  goals: 'goals',
  'goal-form': 'goals',
  'cash-flow': 'cashFlow',
  'expected-income-form': 'cashFlow',
  trends: 'trends',
  notifications: 'notifications',
  settings: 'settings',
  profile: 'settings',
  statements: 'settings',
};

export const sectionOf = (pathname: string): AppSection => SECTION_OF[pathname.split('/').filter(Boolean)[0] ?? ''] ?? 'home';
