import { useParams, useSearchParams } from 'react-router';
import { type TransactionDetailController, useTransactionDetailController } from '../../../../src/controllers/transactionDetailController';
import { type TransactionsController, useTransactionsController } from '../../../../src/controllers/transactionsController';
import { progress, remaining } from '../../../../src/models/budget';
import { formatMoney, signedMoney } from '../../../../src/models/money';
import type { FilterKind } from '../../../../src/models/transaction';
import { AsyncContent } from '../../ui/AsyncContent';
import { Button, IconButton } from '../../ui/Button';
import { Icon, iconFor, IconTile } from '../../ui/Icon';
import { ProgressBar, StatusBadge } from '../../ui/money';
import { Card, EmptyState, List, Page, PageHeader, Section } from '../../ui/page';
import { TransactionRow } from './shared';

// ── Transactions ──────────────────────────────────────────────────────────────

const FILTERS: { kind: FilterKind; label: string; icon: 'account-balance' | 'category' | 'event' }[] = [
  { kind: 'account', label: 'Account', icon: 'account-balance' },
  { kind: 'category', label: 'Category', icon: 'category' },
  { kind: 'date', label: 'Date', icon: 'event' },
];

export function TransactionsPage({ c }: { c: TransactionsController }) {
  return (
    <Page>
      <PageHeader title="Transactions" />
      <div className="toolbar">
        <div className="search search--page" role="search" aria-label="Transactions">
          <Icon name="search" className="search__icon" />
          <input
            type="search"
            className="search__input"
            placeholder="Search merchant, category, note or amount"
            aria-label="Search transactions"
            value={c.searchText}
            onChange={(e) => c.search(e.target.value)}
            enterKeyHint="search"
          />
          {c.searchText && <IconButton icon="close" label="Clear search" onClick={c.clearSearch} className="icon-btn--small" />}
        </div>
        <div className="filter-chips" role="group" aria-label="Filters">
          {FILTERS.map((f) => {
            const chosen = c.query[f.kind];
            return (
              <button key={f.kind} type="button" className={chosen ? 'chip is-selected' : 'chip'} aria-haspopup="dialog" onClick={() => void c.pickFilter(f.kind)}>
                <Icon name={f.icon} size={18} />
                <span className="visually-hidden">{f.label}: </span>
                {chosen?.label ?? f.label}
                <Icon name="arrow-drop-down" size={18} />
              </button>
            );
          })}
        </div>
      </div>
      <AsyncContent state={c.state} onRetry={c.reload}>
        {(groups) =>
          groups.length === 0 ? (
            <EmptyState icon="search-off" title="No transactions found">
              {c.searchText ? 'Try a different search or clear the filters.' : 'Transactions from your linked bank show up here.'}
            </EmptyState>
          ) : (
            <div className="day-groups" aria-live="polite">
              {groups.map((g) => (
                // Days are headed (h2), not landmarks: dozens of regions would flood the landmarks list.
                <section key={g.dayLabel} className="day-group">
                  <h2 className="day-group__head">
                    <span>{g.dayLabel}</span>
                    <span className="day-group__total">{signedMoney(g.total)}</span>
                  </h2>
                  <List>
                    {g.items.map((t) => (
                      <TransactionRow key={t.id} t={t} onOpen={c.openTransaction} />
                    ))}
                  </List>
                </section>
              ))}
            </div>
          )
        }
      </AsyncContent>
    </Page>
  );
}

/** Opened with ?category= and/or ?q= (from a trend, a budget or the search box). */
export function TransactionsRoute() {
  const [params] = useSearchParams();
  const key = params.toString();
  return <TransactionsView key={key} category={params.get('category') ?? undefined} search={params.get('q') ?? undefined} />;
}

function TransactionsView({ category, search }: { category?: string; search?: string }) {
  return <TransactionsPage c={useTransactionsController(category, search)} />;
}

// ── Transaction detail ────────────────────────────────────────────────────────

export function TransactionDetailPage({ c }: { c: TransactionDetailController }) {
  const t = c.state.data?.transaction;
  return (
    <Page>
      <PageHeader title={t?.title ?? 'Transaction'} onBack={c.back} eyebrow="Transaction" />
      <AsyncContent state={c.state} onRetry={c.reload}>
        {({ transaction: tx, categories }) => (
          <div className="detail-grid">
            <Card className="detail-hero">
              <IconTile iconKey={tx.iconKey} size={56} />
              <p className={tx.amount > 0 ? 'detail-hero__amount amount--in' : 'detail-hero__amount'}>{signedMoney(tx.amount)}</p>
              <p className="muted">{tx.dateLabel}</p>
              <dl className="details">
                <div>
                  <dt>Merchant</dt>
                  <dd>{tx.merchantLabel}</dd>
                </div>
                <div>
                  <dt>Account</dt>
                  <dd>{tx.accountLabel}</dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>{tx.statusLabel}</dd>
                </div>
              </dl>
            </Card>
            <div className="detail-side">
              <Section title="Categories">
                <p className="muted small">The first one you pick is the main category: the full amount counts there in spending and budgets.</p>
                <div className="chips" role="group" aria-label="Categories">
                  {categories.map((cat) => {
                    const index = c.selected.indexOf(cat.id);
                    const on = index >= 0;
                    return (
                      <button key={cat.id} type="button" className={on ? 'chip is-selected' : 'chip'} aria-pressed={on} onClick={() => void c.toggle(cat)}>
                        <Icon name={iconFor(cat.iconKey)} size={18} />
                        {cat.name}
                        {index === 0 && <span className="chip__tag">Main</span>}
                      </button>
                    );
                  })}
                  <button type="button" className="chip chip--dashed" onClick={c.newCategory}>
                    <Icon name="add" size={18} />
                    New category
                  </button>
                </div>
              </Section>
              {c.budget && (
                <Section title="Budget">
                  <button type="button" className="card card--button" onClick={c.openBudget}>
                    <span className="row-between">
                      <span>
                        <strong>{c.budget.category.name}</strong> · {c.budget.periodLabel}
                      </span>
                      <StatusBadge status={c.budget.category.status} />
                    </span>
                    <ProgressBar value={progress(c.budget.category)} status={c.budget.category.status} label={`${c.budget.category.name} budget`} />
                    <span className="muted small">
                      {formatMoney(c.budget.category.spent)} of {formatMoney(c.budget.category.limit)} ·{' '}
                      {remaining(c.budget.category) >= 0 ? `${formatMoney(remaining(c.budget.category))} left` : `${formatMoney(-remaining(c.budget.category))} over`}
                    </span>
                  </button>
                </Section>
              )}
              <Section
                title="Note"
                action={
                  <Button variant="link" icon={tx.note ? 'edit' : 'add'} onClick={c.editNote}>
                    {tx.note ? 'Edit note' : 'Add a note'}
                  </Button>
                }
              >
                {tx.note ? <p className="note">{tx.note}</p> : <p className="muted">No note yet.</p>}
              </Section>
            </div>
          </div>
        )}
      </AsyncContent>
    </Page>
  );
}

export function TransactionDetailRoute() {
  const { id = '' } = useParams();
  return <TransactionDetailPage c={useTransactionDetailController(id)} />;
}

