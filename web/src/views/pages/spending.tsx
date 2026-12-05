import { useParams, useSearchParams } from 'react-router';
import { type SpendingCategoryController, useSpendingCategoryController } from '../../../../src/controllers/spendingCategoryController';
import { type SpendingController, useSpendingController } from '../../../../src/controllers/spendingController';
import { formatMoney } from '../../../../src/models/money';
import { AsyncContent } from '../../ui/AsyncContent';
import { Button } from '../../ui/Button';
import { BarChart } from '../../ui/charts';
import { IconTile } from '../../ui/Icon';
import { Amount, Change } from '../../ui/money';
import { Card, EmptyState, List, Page, PageHeader, Section, Stat } from '../../ui/page';
import { SegmentedControl } from '../../ui/SegmentedControl';
import { TransactionRow } from './shared';

// ── Spending ──────────────────────────────────────────────────────────────────

export function SpendingPage({ c }: { c: SpendingController }) {
  return (
    <Page width="wide">
      <PageHeader
        title="Spending"
        actions={
          <Button variant="ghost" icon="date-range" onClick={c.chooseDateRange}>
            Custom range
          </Button>
        }
      />
      <SegmentedControl label="Period" options={c.rangeLabels} selected={c.range} onSelect={c.setRange} block />
      <AsyncContent state={c.state} onRetry={c.reload} skeleton="cards">
        {(d) => (
          <div className="two-col">
            <Card className="two-col__main">
              <div className="row-between">
                <Stat label={d.periodTitle} value={formatMoney(d.total)} />
                <Change percent={d.changePercent} />
              </div>
              <BarChart bars={d.bars} highlighted={d.highlightedBar} label={d.periodTitle} />
            </Card>
            <Section title="By category" className="two-col__side">
              {d.categories.length ? (
                <ul className="category-list">
                  {d.categories.map((cat) => (
                    <li key={cat.id}>
                      <button type="button" className="category-row" onClick={() => c.openCategory(cat.id)}>
                        <IconTile iconKey={cat.iconKey} />
                        <span className="category-row__main">
                          <span className="category-row__top">
                            <span className="category-row__name">{cat.name}</span>
                            <Amount value={cat.amount} />
                          </span>
                          <span className="share" aria-hidden>
                            <span className="share__bar" style={{ width: `${Math.round(cat.share * 100)}%` }} />
                          </span>
                          <span className="category-row__bottom">
                            <span className="muted small">{Math.round(cat.share * 100)}% of spending</span>
                            <Change percent={cat.changePercent} />
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState icon="data-usage" title="No spending in this period" />
              )}
            </Section>
          </div>
        )}
      </AsyncContent>
    </Page>
  );
}

export const SpendingRoute = () => <SpendingPage c={useSpendingController()} />;

// ── Spending category ─────────────────────────────────────────────────────────

export function SpendingCategoryPage({ c }: { c: SpendingCategoryController }) {
  const d = c.state.data;
  return (
    <Page width="wide">
      <PageHeader title={d?.name ?? 'Spending'} subtitle={d?.periodTitle} onBack={c.back} eyebrow="Spending" />
      <AsyncContent state={c.state} onRetry={c.reload} skeleton="cards">
        {(d) => (
          <div className="two-col">
            <div className="two-col__main stack">
              <Card>
                <div className="row-between">
                  <Stat label={d.periodTitle} value={formatMoney(d.amount)} detail={`${Math.round(d.shareOfTotal * 100)}% of all spending`} />
                  <Change percent={d.changePercent} />
                </div>
                <BarChart bars={d.bars} highlighted={d.highlightedBar} label={`${d.name}, ${d.periodTitle}`} />
              </Card>
              <div className="stat-row">
                <Card>
                  <Stat label="Transactions" value={d.transactionCount} />
                </Card>
                <Card>
                  <Stat label="Average" value={d.averageAmount === undefined ? '--' : formatMoney(d.averageAmount)} />
                </Card>
                <Card>
                  <Stat label="Largest" value={d.largestAmount === undefined ? '--' : formatMoney(d.largestAmount)} />
                </Card>
              </div>
            </div>
            <Section title="Transactions" className="two-col__side">
              {d.transactions.length ? (
                <List>
                  {d.transactions.map((t) => (
                    <TransactionRow key={t.id} t={t} onOpen={c.openTransaction} />
                  ))}
                </List>
              ) : (
                <EmptyState title="No transactions in this period" />
              )}
            </Section>
          </div>
        )}
      </AsyncContent>
    </Page>
  );
}

export function SpendingCategoryRoute() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  return <SpendingCategoryPage c={useSpendingCategoryController(id, Number(params.get('range') ?? 0) || 0)} />;
}
