import { type CashFlowController, useCashFlowController } from '../../../../src/controllers/cashFlowController';
import { type ExpectedIncomeFormController, useExpectedIncomeFormController } from '../../../../src/controllers/expectedIncomeFormController';
import { type GoalFormController, useGoalFormController } from '../../../../src/controllers/goalFormController';
import { type GoalsController, useGoalsController } from '../../../../src/controllers/goalsController';
import { type TrendsController, useTrendsController } from '../../../../src/controllers/trendsController';
import { goalProgress, goalRemaining, hasProgress, type SavingsGoal } from '../../../../src/models/goal';
import { formatMoney, signedMoney } from '../../../../src/models/money';
import { TREND_DIRECTION_LABEL, type TrendDirection } from '../../../../src/models/trend';
import { AsyncContent } from '../../ui/AsyncContent';
import { Button, IconButton } from '../../ui/Button';
import { CashFlowChart } from '../../ui/charts';
import { DateField, Form, MoneyField, TextField } from '../../ui/fields';
import { Icon, iconFor, type IconName, IconTile } from '../../ui/Icon';
import { ProgressBar } from '../../ui/money';
import { Card, EmptyState, Page, PageHeader, Section, Stat } from '../../ui/page';
import { SegmentedControl } from '../../ui/SegmentedControl';

const missing = '--';

// ── Savings goals ─────────────────────────────────────────────────────────────

/** [tip] with its highlighted part in bold. */
function Tip({ tip, highlight }: { tip: string; highlight?: string }) {
  const at = highlight ? tip.indexOf(highlight) : -1;
  if (!highlight || at < 0) return <>{tip}</>;
  return (
    <>
      {tip.slice(0, at)}
      <strong>{highlight}</strong>
      {tip.slice(at + highlight.length)}
    </>
  );
}

function GoalCard({ g, c }: { g: SavingsGoal; c: GoalsController }) {
  const name = g.name ?? 'Unnamed goal';
  const left = goalRemaining(g);
  return (
    <li className="card goal">
      <div className="goal__head">
        <IconTile iconKey={g.iconKey} highlight />
        <div className="goal__titles">
          <h2 className="goal__name">{name}</h2>
          {g.subtitle && <p className="muted small">{g.subtitle}</p>}
        </div>
        <IconButton icon="edit" label={`Edit ${name}`} onClick={c.editGoal} />
      </div>
      <div className="row-between">
        <Stat label="Saved" value={g.saved === undefined ? missing : formatMoney(g.saved)} />
        <Stat label="Target" value={g.target === undefined ? missing : formatMoney(g.target)} />
      </div>
      {hasProgress(g) ? (
        <ProgressBar value={goalProgress(g)} label={`${name}: ${Math.round(goalProgress(g) * 100)}% saved`} />
      ) : (
        <p className="muted small">Progress isn’t available for this goal.</p>
      )}
      {left !== undefined && <p className="small">{left > 0 ? `${formatMoney(left)} to go` : 'Goal reached'}</p>}
      {g.tip && (
        <p className="goal__tip">
          <Icon name="lightbulb-outline" size={18} /> <span><Tip tip={g.tip} highlight={g.tipHighlight} /></span>
        </p>
      )}
      {g.contributions.length > 0 && (
        <details className="goal__history">
          <summary>Recent contributions</summary>
          <ul>
            {g.contributions.map((x, i) => (
              <li key={i} className="row-between small">
                <span>{x.dateLabel}</span>
                <span className="amount amount--in">{signedMoney(x.amount)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      <Button variant="secondary" icon="add" onClick={() => void c.contribute(g)}>
        Add money
      </Button>
    </li>
  );
}

export function GoalsPage({ c }: { c: GoalsController }) {
  return (
    <Page width="wide">
      <PageHeader
        title="Savings goals"
        eyebrow="Tools"
        onBack={c.back}
        actions={
          <Button icon="add" onClick={c.addGoal}>
            New goal
          </Button>
        }
      />
      <AsyncContent state={c.state} onRetry={c.reload} skeleton="cards">
        {(d) => (
          <>
            <Card tone="dark">
              <Stat label="Total saved" value={d.totalSaved === undefined ? missing : formatMoney(d.totalSaved)} detail={d.subtitle} />
            </Card>
            {d.goals.length === 0 ? (
              <EmptyState icon="savings" title="No goals yet" action={<Button onClick={c.addGoal}>Create a goal</Button>}>
                Saving for something? Set a target and track it here, apart from your spending budgets.
              </EmptyState>
            ) : (
              <ul className="goal-grid" aria-label="Goals">
                {d.goals.map((g) => (
                  <GoalCard key={g.id} g={g} c={c} />
                ))}
              </ul>
            )}
          </>
        )}
      </AsyncContent>
    </Page>
  );
}

export const GoalsRoute = () => <GoalsPage c={useGoalsController()} />;

// ── New goal ──────────────────────────────────────────────────────────────────

export function GoalFormPage({ c }: { c: GoalFormController }) {
  const e = c.fieldErrors;
  return (
    <Page width="narrow">
      <PageHeader title="New goal" eyebrow="Savings goals" onBack={c.back} />
      <Form onSubmit={c.save} errors={e} label="New goal">
        <TextField name="name" label="Name" value={c.name} onChange={c.setName} error={e.name} placeholder="Emergency fund" autoComplete="off" />
        <div className="form__pair">
          <MoneyField name="target" label="Target" value={c.target} onChange={c.setTarget} error={e.target} />
          <MoneyField name="saved" label="Saved so far" value={c.saved} onChange={c.setSaved} error={e.saved} hint="Optional" />
        </div>
        <DateField name="targetDate" label="Target date" value={c.targetDate} onChange={c.pickTargetDate} min={c.earliestTargetDate} error={e.targetDate} hint="Optional" />
        <fieldset className={e.icon ? 'fieldset field--error' : 'fieldset'}>
          <legend className="fieldset__legend">Icon</legend>
          <div className="icon-picker">
            {c.icons.map((icon) => (
              <label key={icon.key} className={c.iconKey === icon.key ? 'icon-choice is-selected' : 'icon-choice'} title={icon.label}>
                <input type="radio" name="icon" checked={c.iconKey === icon.key} onChange={() => c.setIconKey(icon.key)} aria-label={icon.label} />
                <Icon name={iconFor(icon.key)} />
              </label>
            ))}
          </div>
          {e.icon && <p className="field__error">{e.icon}</p>}
        </fieldset>
        <div className="form__actions">
          <Button variant="ghost" onClick={c.back}>
            Cancel
          </Button>
          <Button type="submit" busy={c.submitting}>
            Create goal
          </Button>
        </div>
      </Form>
    </Page>
  );
}

export const GoalFormRoute = () => <GoalFormPage c={useGoalFormController()} />;

// ── Cash flow ─────────────────────────────────────────────────────────────────

export function CashFlowPage({ c }: { c: CashFlowController }) {
  const d = c.state.data;
  return (
    <Page width="wide">
      <PageHeader
        title="Cash flow projection"
        eyebrow="Tools"
        onBack={c.back}
        actions={
          <Button icon="add" onClick={c.addIncome}>
            Expected income
          </Button>
        }
      />
      {d && (
        <div className="toolbar toolbar--wrap">
          <SegmentedControl label="Range" options={d.rangeLabels} selected={d.selectedRange} onSelect={c.setRange} />
          <SegmentedControl label="Income scenario" options={d.scenarioLabels} selected={d.selectedScenario} onSelect={c.setScenario} />
        </div>
      )}
      <AsyncContent state={c.state} onRetry={c.reload} skeleton="cards">
        {(d) => (
          <div className="two-col">
            <div className="two-col__main stack">
              <div className="stat-row">
                <Card tone="dark">
                  <Stat label={d.projectedDateLabel} value={formatMoney(d.projectedAmount)} />
                </Card>
                {d.lowestAmount !== undefined && (
                  <Card>
                    <Stat label="Lowest point" value={formatMoney(d.lowestAmount)} detail={d.lowestDescription} tone={d.lowestAmount < 0 ? 'bad' : undefined} />
                  </Card>
                )}
              </div>
              <Card>
                <h2 className="card__title">{d.chartTitle}</h2>
                <CashFlowChart chart={d.chart} label={`${d.chartTitle}. ${d.projectedDateLabel}: ${formatMoney(d.projectedAmount)}.${d.lowestAmount !== undefined ? ` Lowest ${formatMoney(d.lowestAmount)} ${d.lowestDescription ?? ''}` : ''}`} />
              </Card>
            </div>
            <Section title="Breakdown" className="two-col__side">
              <ul className="list">
                {d.breakdown.map((line, i) => (
                  <li key={`${line.title}-${i}`} className="list-row">
                    <div className="list-row__inner">
                      <span className="list-row__text">
                        <span className="list-row__title">{line.title}</span>
                        <span className="list-row__subtitle">{line.subtitle}</span>
                      </span>
                      {/* Amounts are positive; the tone says which way the money goes (as on the phone). */}
                      <span className={`amount amount--${line.tone}`}>
                        {line.tone === 'positive' ? `+${formatMoney(line.amount)}` : line.tone === 'negative' ? `−${formatMoney(line.amount)}` : formatMoney(line.amount)}
                      </span>
                      {line.expectedIncomeId && <IconButton icon="delete-outline" label={`Remove ${line.title}`} onClick={() => void c.removeIncome(line)} />}
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
          </div>
        )}
      </AsyncContent>
    </Page>
  );
}

export const CashFlowRoute = () => <CashFlowPage c={useCashFlowController()} />;

// ── Expected income ───────────────────────────────────────────────────────────

export function ExpectedIncomeFormPage({ c }: { c: ExpectedIncomeFormController }) {
  const e = c.fieldErrors;
  return (
    <Page width="narrow">
      <PageHeader title="Add expected income" eyebrow="Cash flow" onBack={c.back} subtitle="A tax refund, a freelance payment: one-off money you expect. It’s added to the projection." />
      <Form onSubmit={c.save} errors={e} label="Add expected income">
        <TextField name="name" label="What it is" value={c.name} onChange={c.setName} error={e.name} placeholder="Tax refund" autoComplete="off" />
        <div className="form__pair">
          <MoneyField name="amount" label="Amount" value={c.amount} onChange={c.setAmount} error={e.amount} />
          <DateField name="date" label="Expected on" value={c.date} onChange={c.setDate} min={c.earliestDate} error={e.date} />
        </div>
        <div className="form__actions">
          <Button variant="ghost" onClick={c.back}>
            Cancel
          </Button>
          <Button type="submit" busy={c.submitting}>
            Add income
          </Button>
        </div>
      </Form>
    </Page>
  );
}

export const ExpectedIncomeFormRoute = () => <ExpectedIncomeFormPage c={useExpectedIncomeFormController()} />;

// ── Trends ────────────────────────────────────────────────────────────────────

const TREND_ICON: Record<TrendDirection, IconName> = { rising: 'trending-up', steady: 'trending-flat', falling: 'trending-down' };

export function TrendsPage({ c }: { c: TrendsController }) {
  return (
    <Page>
      <PageHeader title="Plaid TrendScore" eyebrow="Tools" onBack={c.back} />
      <AsyncContent state={c.state} onRetry={c.reload} skeleton="cards">
        {(d) => (
          <>
            <Card tone="lime">
              <p className="card__title">{d.headline}</p>
            </Card>
            {d.trends.length === 0 ? (
              <EmptyState icon="insights" title="No trends yet">
                Trends appear once there’s a few weeks of bank data.
              </EmptyState>
            ) : (
              <ul className="trend-list" aria-label="Trends">
                {d.trends.map((t) => (
                  <li key={t.id} className="card trend">
                    <p className={`trend__direction trend__direction--${t.direction}`}>
                      <Icon name={TREND_ICON[t.direction]} size={18} />
                      {TREND_DIRECTION_LABEL[t.direction]}
                    </p>
                    <h2 className="card__title">{t.title}</h2>
                    <p>{t.body}</p>
                    <Button variant="link" icon="arrow-forward" onClick={() => c.openTrend(t)}>
                      {t.actionLabel}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {d.aboutText && <p className="muted small">{d.aboutText}</p>}
          </>
        )}
      </AsyncContent>
    </Page>
  );
}

export const TrendsRoute = () => <TrendsPage c={useTrendsController()} />;
