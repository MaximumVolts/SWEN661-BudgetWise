import { type AccountsController, useAccountsController } from '../../../../src/controllers/accountsController';
import { type AddAccountController, useAddAccountController } from '../../../../src/controllers/addAccountController';
import { type DashboardController, useDashboardController } from '../../../../src/controllers/dashboardController';
import { progress, remaining } from '../../../../src/models/budget';
import type { DashboardData } from '../../../../src/models/dashboard';
import { formatMoney } from '../../../../src/models/money';
import { TREND_DIRECTION_LABEL } from '../../../../src/models/trend';
import { AsyncContent } from '../../ui/AsyncContent';
import { Button } from '../../ui/Button';
import { SpendChart } from '../../ui/charts';
import { Icon, iconFor, IconTile } from '../../ui/Icon';
import { Amount, ProgressBar, StatusBadge } from '../../ui/money';
import { Card, EmptyState, List, ListRow, Page, PageHeader, Section, Stat } from '../../ui/page';
import { TransactionRow } from './shared';

// ── Home (dashboard) ──────────────────────────────────────────────────────────

export function DashboardPage({ c }: { c: DashboardController }) {
  return (
    <Page width="wide">
      <PageHeader
        title="Home"
        subtitle={c.state.data?.dateLabel}
        actions={
          <Button variant="secondary" icon="sync" onClick={c.sync}>
            Sync
          </Button>
        }
      />
      <AsyncContent state={c.state} onRetry={c.reload} skeleton="cards">
        {(d) => (
          <>
            {d.reviewBanner && (
              <button type="button" className="review-banner" onClick={c.openNotifications}>
                <Icon name="notifications-active" />
                <span>
                  <strong>{d.reviewBanner.title}</strong>
                  <span>{d.reviewBanner.subtitle}</span>
                </span>
                <Icon name="chevron-right" />
              </button>
            )}
            <div className="dash-grid">
              <SpendCard d={d} c={c} />
              <AccountsCard d={d} c={c} />
              <Section
                title="Recent transactions"
                className="dash-grid__span-xl"
                action={
                  <Button variant="link" onClick={c.openTransactions}>
                    See all
                  </Button>
                }
              >
                {d.recentTransactions.length ? (
                  <List label="Recent transactions">
                    {d.recentTransactions.map((t) => (
                      <TransactionRow key={t.id} t={t} onOpen={c.openTransaction} />
                    ))}
                  </List>
                ) : (
                  <EmptyState title="No transactions yet" />
                )}
              </Section>
              <BudgetCard d={d} c={c} />
              <Section
                title="Upcoming bills"
                action={
                  <Button variant="link" onClick={c.openBills}>
                    See all
                  </Button>
                }
              >
                {d.upcomingBills.length ? (
                  <List label="Upcoming bills">
                    {d.upcomingBills.map((b) => (
                      <ListRow
                        key={b.id}
                        iconKey={b.iconKey}
                        title={b.title}
                        subtitle={b.isOverdue ? <span className="text-bad">{b.subtitle}</span> : b.subtitle}
                        trailing={<Amount value={b.amount} />}
                        onClick={() => c.openBill(b.id)}
                        chevron
                      />
                    ))}
                  </List>
                ) : (
                  <EmptyState icon="event-available" title="No bills due soon" />
                )}
              </Section>
              {d.featuredTrend && (
                <Section
                  title="Trends for you"
                  action={
                    <Button variant="link" onClick={c.openTrends}>
                      See all
                    </Button>
                  }
                >
                  <Card tone="lime">
                    <p className="eyebrow">
                      {TREND_DIRECTION_LABEL[d.featuredTrend.direction]}
                      {d.featuredTrendSource ? ` · ${d.featuredTrendSource}` : ''}
                    </p>
                    <h3 className="card__title">{d.featuredTrend.title}</h3>
                    <p>{d.featuredTrend.body}</p>
                    <Button variant="secondary" onClick={() => c.openTrendTransactions(d.featuredTrend!.id)}>
                      {d.featuredTrend.actionLabel}
                    </Button>
                  </Card>
                </Section>
              )}
              <Section title="More tools" className="dash-grid__wide">
                <ul className="tool-grid">
                  {d.tools.map((tool) => (
                    <li key={tool.id}>
                      <button type="button" className={tool.accent ? 'tool tool--accent' : 'tool'} onClick={() => c.openTool(tool.id)}>
                        <Icon name={iconFor(tool.iconKey)} />
                        <span className="tool__title">{tool.title}</span>
                        <span className="tool__sub">{tool.subtitle}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </Section>
            </div>
          </>
        )}
      </AsyncContent>
    </Page>
  );
}

function SpendCard({ d, c }: { d: DashboardData; c: DashboardController }) {
  const s = d.spend;
  const delta = s.deltaAmount !== undefined && `${formatMoney(s.deltaAmount)} ${s.deltaIsAbove ? 'more' : 'less'} than ${s.deltaPeriodLabel ?? 'last period'}`;
  return (
    <Card tone="dark" className="spend-card dash-grid__wide">
      <p className="eyebrow">{s.title}</p>
      <p className="spend-card__amount">{formatMoney(s.amount)}</p>
      {delta && (
        <p className={s.deltaIsAbove ? 'spend-card__delta is-above' : 'spend-card__delta'}>
          <Icon name={s.deltaIsAbove ? 'arrow-upward' : 'arrow-downward'} size={16} />
          {delta}
        </p>
      )}
      <SpendChart chart={s.chart} label={`${s.title}: ${formatMoney(s.amount)}${delta ? `, ${delta}` : ''}`} />
      <div className="legend" aria-hidden>
        <span className="legend__item legend__item--current">{s.currentLegend}</span>
        <span className="legend__item legend__item--projected">Projected</span>
        {s.previousLegend && <span className="legend__item legend__item--previous">{s.previousLegend}</span>}
      </div>
      {d.paydayLabel && (
        <p className="spend-card__payday">
          <Icon name="payments" size={18} />
          {d.paydayLabel}
          <button type="button" className="icon-btn icon-btn--small" aria-label="About payday estimate" title="About payday estimate" onClick={c.paydayInfo}>
            <Icon name="info-outline" size={18} />
          </button>
        </p>
      )}
    </Card>
  );
}

function AccountsCard({ d, c }: { d: DashboardData; c: DashboardController }) {
  return (
    <Section
      title="Accounts"
      action={
        <Button variant="link" onClick={c.openAddAccount}>
          Add account
        </Button>
      }
    >
      {d.accounts.length ? (
        <List label="Accounts">
          {d.accounts.map((a) => (
            <ListRow
              key={a.id}
              iconKey={a.iconKey}
              highlight={a.tone === 'accent'}
              title={a.name}
              subtitle={a.tone === 'alert' ? <span className="text-bad">{a.subtitle}</span> : a.subtitle}
              trailing={<Amount value={a.balance} />}
              onClick={c.openAccounts}
              chevron
            />
          ))}
        </List>
      ) : (
        <EmptyState icon="account-balance" title="No bank connected yet" action={<Button onClick={c.openAddAccount}>Connect a bank</Button>} />
      )}
      {d.lastSyncLabel && <p className="muted small">{d.lastSyncLabel}</p>}
    </Section>
  );
}

function BudgetCard({ d, c }: { d: DashboardData; c: DashboardController }) {
  const b = d.budget;
  return (
    <Section
      title="Your budget"
      action={
        <Button variant="link" onClick={c.openBudgets}>
          See budget
        </Button>
      }
    >
      {b ? (
        <Card>
          <div className="row-between">
            <Stat label={b.periodLabel} value={formatMoney(b.spent)} detail={`of ${formatMoney(b.limit)}`} />
            <StatusBadge status={b.status} />
          </div>
          <ProgressBar value={progress(b)} status={b.status} label={`${b.periodLabel}: ${formatMoney(b.spent)} of ${formatMoney(b.limit)}`} />
          {b.statusLabel && <p className="muted small">{b.statusLabel}</p>}
          <ul className="mini-budgets">
            {d.budgetCategories.map((cat) => (
              <li key={cat.id}>
                <button type="button" className="mini-budget" onClick={() => c.openBudgetCategory(cat.id)}>
                  <IconTile iconKey={cat.iconKey} size={32} />
                  <span className="mini-budget__name">{cat.name}</span>
                  <span className="mini-budget__left">{remaining(cat) >= 0 ? `${formatMoney(remaining(cat))} left` : `${formatMoney(-remaining(cat))} over`}</span>
                  <ProgressBar value={progress(cat)} status={cat.status} label={`${cat.name}: ${formatMoney(cat.spent)} of ${formatMoney(cat.limit)}`} />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <EmptyState icon="account-balance-wallet" title="No budgets yet" action={<Button onClick={c.openBudgets}>Set up budgets</Button>} />
      )}
    </Section>
  );
}

export const DashboardRoute = () => <DashboardPage c={useDashboardController()} />;

// ── Accounts ──────────────────────────────────────────────────────────────────

export function AccountsPage({ c }: { c: AccountsController }) {
  return (
    <Page>
      <PageHeader
        title="Accounts"
        onBack={c.back}
        actions={
          <>
            <Button variant="secondary" icon="sync" onClick={c.sync}>
              Sync
            </Button>
            <Button icon="add" onClick={c.addAccount}>
              Add
            </Button>
          </>
        }
      />
      <AsyncContent state={c.state} onRetry={c.reload}>
        {(d) =>
          d.groups.length === 0 ? (
            <EmptyState icon="account-balance" title="No accounts" action={<Button onClick={c.addAccount}>Connect a bank</Button>}>
              {d.emptyMessage}
            </EmptyState>
          ) : (
            <>
              {d.summary && (
                <div className="stat-row">
                  <Card>
                    <Stat label="Cash" value={formatMoney(d.summary.cash)} detail={`${d.summary.cashAccounts} account${d.summary.cashAccounts === 1 ? '' : 's'}`} />
                  </Card>
                  <Card>
                    <Stat label="Owed" value={formatMoney(d.summary.owed)} detail={`${d.summary.owedAccounts} account${d.summary.owedAccounts === 1 ? '' : 's'}`} tone={d.summary.owed > 0 ? 'bad' : undefined} />
                  </Card>
                </div>
              )}
              {d.groups.map((g) => (
                <Section key={`${g.institution}-${g.title}`} title={g.title}>
                  <p className="muted small">{g.institution}</p>
                  <List label={g.title}>
                    {g.accounts.map((a) => (
                      <ListRow key={a.id} iconKey={a.iconKey} title={a.name} subtitle={`${a.subtitle} · ${a.syncLabel}`} trailing={<Amount value={a.balance} />} onClick={c.openAccount} />
                    ))}
                  </List>
                </Section>
              ))}
              <Button variant="ghost" icon="tune" onClick={c.openOptions}>
                Manage bank connections
              </Button>
            </>
          )
        }
      </AsyncContent>
    </Page>
  );
}

export const AccountsRoute = () => <AccountsPage c={useAccountsController()} />;

// ── Add account ───────────────────────────────────────────────────────────────

export function AddAccountPage({ c }: { c: AddAccountController }) {
  return (
    <Page width="narrow">
      <PageHeader title="Add an account" subtitle="Choose one of Plaid’s sandbox test banks to link." onBack={c.back} />
      <AsyncContent state={c.state} onRetry={c.reload}>
        {(banks) => (
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault();
              void c.connect();
            }}
          >
            <fieldset className="fieldset">
              <legend className="fieldset__legend">Test banks</legend>
              <div className="radio-cards">
                {banks.map((b) => (
                  <label key={b.id} className={['radio-card', c.selected?.id === b.id && 'is-selected', b.isLinked && 'is-disabled'].filter(Boolean).join(' ')}>
                    <input type="radio" name="bank" checked={c.selected?.id === b.id} disabled={b.isLinked} onChange={() => c.choose(b.id)} />
                    <IconTile iconKey="bank" size={36} />
                    <span>
                      <span className="radio-card__title">{b.name}</span>
                      <span className="radio-card__sub">{b.isLinked ? 'Already connected' : 'Sandbox test bank'}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <Button type="submit" block icon="link" busy={c.connecting} disabled={!c.selected}>
              {c.connecting ? 'Connecting…' : c.selected ? `Connect ${c.selected.name}` : 'Every test bank is connected'}
            </Button>
          </form>
        )}
      </AsyncContent>
    </Page>
  );
}

export const AddAccountRoute = () => <AddAccountPage c={useAddAccountController()} />;
