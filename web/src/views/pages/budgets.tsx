import { useParams, useSearchParams } from 'react-router';
import { type BudgetCategoryController, useBudgetCategoryController } from '../../../../src/controllers/budgetCategoryController';
import { type BudgetFormController, useBudgetFormController } from '../../../../src/controllers/budgetFormController';
import { type BudgetsController, useBudgetsController } from '../../../../src/controllers/budgetsController';
import { type ManageBudgetsController, useManageBudgetsController } from '../../../../src/controllers/manageBudgetsController';
import { type BudgetCategory, type BudgetOverview, progress, remaining } from '../../../../src/models/budget';
import type { AsyncState } from '../../../../src/utils/asyncState';
import { formatMoney } from '../../../../src/models/money';
import { AsyncContent } from '../../ui/AsyncContent';
import { Button } from '../../ui/Button';
import { Form, MoneyField, SelectField } from '../../ui/fields';
import { Icon, IconTile } from '../../ui/Icon';
import { Amount, ProgressBar, StatusBadge } from '../../ui/money';
import { Card, EmptyState, List, ListRow, Page, PageHeader, Section, Stat } from '../../ui/page';
import { SegmentedControl } from '../../ui/SegmentedControl';
import { TransactionRow } from './shared';

const leftOrOver = (b: { spent: number; limit: number }) => (remaining(b) >= 0 ? `${formatMoney(remaining(b))} left` : `${formatMoney(-remaining(b))} over`);

// ── Budgets ───────────────────────────────────────────────────────────────────

function BudgetTile({ b, onOpen }: { b: BudgetCategory; onOpen(): void }) {
  return (
    <li>
      <button type="button" className="budget-tile" onClick={onOpen}>
        <span className="budget-tile__head">
          <IconTile iconKey={b.iconKey} />
          <span className="budget-tile__name">{b.name}</span>
          <StatusBadge status={b.status} />
        </span>
        <ProgressBar value={progress(b)} status={b.status} label={`${b.name}: ${formatMoney(b.spent)} of ${formatMoney(b.limit)}`} />
        <span className="budget-tile__foot">
          <span>
            {formatMoney(b.spent)} <span className="muted">of {formatMoney(b.limit)}</span>
          </span>
          <span className={remaining(b) < 0 ? 'text-bad' : 'muted'}>{leftOrOver(b)}</span>
        </span>
      </button>
    </li>
  );
}

export function BudgetsPage({ c }: { c: BudgetsController }) {
  const periods = c.periods.state.data ?? [];
  // The overview loads once the months have: until then, their state is the page's.
  const p = c.periods.state;
  const state: AsyncState<BudgetOverview | undefined> = p.status === 'ready' ? c.overview.state : p.status === 'error' ? { status: 'error', error: p.error } : { status: 'loading' };
  return (
    <Page width="wide">
      <PageHeader
        title="Budgets"
        actions={
          <>
            <Button variant="secondary" icon="tune" onClick={c.openManageBudgets}>
              Manage
            </Button>
            <Button icon="add" onClick={c.newBudget}>
              New budget
            </Button>
          </>
        }
      />
      {periods.length > 0 && <SegmentedControl label="Month" options={periods.map((p) => p.label)} selected={c.selected} onSelect={c.selectPeriod} block />}
      <AsyncContent state={state} onRetry={p.status === 'error' ? c.periods.reload : c.overview.reload} skeleton="cards">
        {(overview) =>
          !overview || overview.categories.length === 0 ? (
            <EmptyState icon="account-balance-wallet" title="No budgets yet" action={<Button onClick={c.newBudget}>Create a budget</Button>}>
              Set a monthly limit for a spending category, and Pace keeps track as you go.
            </EmptyState>
          ) : (
            <>
              <Card tone="dark" className="budget-summary">
                <div className="row-between">
                  <Stat label={overview.summary.periodLabel} value={formatMoney(overview.summary.spent)} detail={`of ${formatMoney(overview.summary.limit)} · ${leftOrOver(overview.summary)}`} />
                  <StatusBadge status={overview.summary.status} />
                </div>
                <ProgressBar value={progress(overview.summary)} status={overview.summary.status} label={`All budgets, ${overview.summary.periodLabel}`} />
                {overview.summary.statusLabel && <p className="small">{overview.summary.statusLabel}</p>}
              </Card>
              <ul className="budget-grid" aria-label="Budgets">
                {overview.categories.map((b) => (
                  <BudgetTile key={b.id} b={b} onOpen={() => c.openCategory(b.id)} />
                ))}
              </ul>
            </>
          )
        }
      </AsyncContent>
    </Page>
  );
}

export const BudgetsRoute = () => <BudgetsPage c={useBudgetsController()} />;

// ── Budget category ───────────────────────────────────────────────────────────

export function BudgetCategoryPage({ c }: { c: BudgetCategoryController }) {
  const d = c.state.data;
  return (
    <Page>
      <PageHeader
        title={d?.name ?? 'Budget'}
        eyebrow="Budget"
        onBack={c.back}
        actions={
          <Button variant="secondary" icon="edit" onClick={c.edit}>
            Edit
          </Button>
        }
      />
      <AsyncContent state={c.state} onRetry={c.reload} skeleton="cards">
        {(d) => (
          <>
            <Card>
              <div className="row-between">
                <Stat label={d.periodLabel} value={formatMoney(d.spent)} detail={`of ${formatMoney(d.limit)} · ${leftOrOver(d)}`} />
                <StatusBadge status={d.status} />
              </div>
              <ProgressBar value={progress(d)} status={d.status} label={`${d.name}: ${formatMoney(d.spent)} of ${formatMoney(d.limit)}`} />
            </Card>
            {(d.paceHeadline || d.paceBody) && (
              <Card tone="lime">
                <p className="card__title">
                  <Icon name="speed" size={20} /> {d.paceHeadline}
                </p>
                {d.paceBody && <p>{d.paceBody}</p>}
              </Card>
            )}
            <Section title="Recent transactions">
              {d.recent.length ? (
                <List>
                  {d.recent.map((t) => (
                    <TransactionRow key={t.id} t={t} onOpen={c.openTransaction} />
                  ))}
                </List>
              ) : (
                <EmptyState title="No spending here yet this month" />
              )}
            </Section>
          </>
        )}
      </AsyncContent>
    </Page>
  );
}

export function BudgetCategoryRoute() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  return <BudgetCategoryPage c={useBudgetCategoryController(id, params.get('period') ?? undefined)} />;
}

// ── Budget form ───────────────────────────────────────────────────────────────

export function BudgetFormPage({ c }: { c: BudgetFormController }) {
  const e = c.fieldErrors;
  return (
    <Page width="narrow">
      <PageHeader title={c.isEditing ? 'Edit budget' : 'New budget'} onBack={c.back} subtitle="A monthly limit for one spending category. It applies to every month." />
      <AsyncContent state={c.state} onRetry={c.reload} skeleton="none">
        {(options) => (
          <Form onSubmit={c.save} errors={e} label={c.isEditing ? 'Edit budget' : 'New budget'}>
            <SelectField
              name="category"
              label="Category"
              value={c.categoryId}
              options={options.categories.map((cat) => ({ id: cat.id, label: cat.name }))}
              onChange={c.pickCategory}
              placeholder="Choose a category"
              error={e.category}
              disabled={c.busy}
            />
            <MoneyField name="limit" label="Monthly limit" value={c.limit} onChange={c.setLimit} error={e.limit} disabled={c.busy} />
            <div className="form__actions">
              {c.isEditing && (
                <Button variant="danger" icon="delete-outline" onClick={c.remove} busy={c.deleting} disabled={c.busy}>
                  Delete
                </Button>
              )}
              <span className="spacer" />
              <Button variant="ghost" onClick={c.back}>
                Cancel
              </Button>
              <Button type="submit" busy={c.submitting} disabled={c.busy}>
                {c.isEditing ? 'Save' : 'Create budget'}
              </Button>
            </div>
          </Form>
        )}
      </AsyncContent>
    </Page>
  );
}

export function BudgetFormRoute() {
  const [params] = useSearchParams();
  const id = params.get('id') ?? undefined;
  return <BudgetFormView key={id ?? 'new'} id={id} />;
}
const BudgetFormView = ({ id }: { id?: string }) => <BudgetFormPage c={useBudgetFormController(id)} />;

// ── Manage budgets ────────────────────────────────────────────────────────────

export function ManageBudgetsPage({ c }: { c: ManageBudgetsController }) {
  return (
    <Page>
      <PageHeader
        title="Budget categories"
        subtitle="Each budget applies to every month."
        onBack={c.back}
        actions={
          <Button icon="add" onClick={c.newBudget}>
            New budget
          </Button>
        }
      />
      <AsyncContent state={c.state} onRetry={c.reload}>
        {(list) =>
          list.length === 0 ? (
            <EmptyState icon="account-balance-wallet" title="No budgets yet" action={<Button onClick={c.newBudget}>Create a budget</Button>} />
          ) : (
            <List label="Budgets">
              {list.map((b) => (
                <ListRow
                  key={b.categoryId}
                  iconKey={b.iconKey}
                  title={b.name}
                  subtitle="Monthly limit"
                  trailing={
                    <span className="row-actions">
                      <Amount value={b.monthlyLimit} />
                      <Button variant="ghost" icon="edit" onClick={() => c.edit(b.categoryId)} aria-label={`Edit ${b.name} budget`}>
                        Edit
                      </Button>
                      <Button variant="ghost" icon="delete-outline" onClick={() => void c.remove(b.categoryId, b.name)} busy={c.deleting === b.categoryId} aria-label={`Delete ${b.name} budget`}>
                        Delete
                      </Button>
                    </span>
                  }
                />
              ))}
            </List>
          )
        }
      </AsyncContent>
    </Page>
  );
}

export const ManageBudgetsRoute = () => <ManageBudgetsPage c={useManageBudgetsController()} />;
