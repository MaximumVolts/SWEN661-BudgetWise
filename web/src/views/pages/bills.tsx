import { useParams, useSearchParams } from 'react-router';
import { type BillDetailController, useBillDetailController } from '../../../../src/controllers/billDetailController';
import { type BillFormController, useBillFormController } from '../../../../src/controllers/billFormController';
import { type BillsController, useBillsController } from '../../../../src/controllers/billsController';
import type { BillsUpcomingData, RecurringData } from '../../../../src/models/bill';
import { formatMoney } from '../../../../src/models/money';
import { RECURRING_KIND_LABEL } from '../../../../src/models/recurring';
import { AsyncContent } from '../../ui/AsyncContent';
import { Button, IconButton } from '../../ui/Button';
import { DateField, Form, MoneyField, SelectField, TextField } from '../../ui/fields';
import { Icon, IconTile } from '../../ui/Icon';
import { Amount } from '../../ui/money';
import { Card, EmptyState, List, ListRow, Page, PageHeader, Section, Stat } from '../../ui/page';
import { SegmentedControl } from '../../ui/SegmentedControl';

// ── Bills ─────────────────────────────────────────────────────────────────────

export function BillsPage({ c }: { c: BillsController }) {
  return (
    <Page width="wide">
      <PageHeader
        title="Bills"
        actions={
          <Button icon="add" onClick={c.addBill}>
            Add bill
          </Button>
        }
      />
      <SegmentedControl label="Show" options={['Upcoming', 'Recurring']} selected={c.tab} onSelect={c.selectTab} block />
      <AsyncContent state={c.state} onRetry={c.reload}>
        {(d) => (c.tab === 0 ? <Upcoming d={d.upcoming} c={c} /> : <Recurring d={d.recurring} c={c} />)}
      </AsyncContent>
    </Page>
  );
}

function Upcoming({ d, c }: { d: BillsUpcomingData; c: BillsController }) {
  return (
    <>
      <Card tone="dark">
        <Stat label={d.summaryLabel} value={formatMoney(d.summaryAmount)} detail={d.summaryDetail} />
      </Card>
      {d.sections.length === 0 ? (
        <EmptyState icon="event-available" title="Nothing due" action={<Button onClick={c.addBill}>Add a bill</Button>}>
          Bills your bank detects, and ones you add, show up here.
        </EmptyState>
      ) : (
        d.sections.map((s) => (
          <Section key={s.title} title={s.title}>
            <List>
              {s.items.map((b) => (
                <ListRow
                  key={b.id}
                  iconKey={b.iconKey}
                  title={b.title}
                  subtitle={
                    b.isOverdue ? (
                      <span className="text-bad">
                        <Icon name="warning" size={14} /> {b.subtitle}
                      </span>
                    ) : (
                      b.subtitle
                    )
                  }
                  trailing={<Amount value={b.amount} />}
                  onClick={() => c.openBill(b.id)}
                  chevron
                />
              ))}
            </List>
          </Section>
        ))
      )}
    </>
  );
}

function Recurring({ d, c }: { d: RecurringData; c: BillsController }) {
  return (
    <>
      <div className="stat-row">
        <Card tone="dark">
          <Stat label="Every month" value={formatMoney(d.monthlyTotal)} detail={`${formatMoney(d.subscriptionsMonthly)} of it subscriptions`} />
        </Card>
        <Card>
          <Stat label="Every year" value={formatMoney(d.yearlyTotal)} />
        </Card>
      </div>
      {d.insight && (
        <Card tone="lime">
          <p>
            <Icon name="lightbulb-outline" size={20} /> {d.insight}
          </p>
        </Card>
      )}
      {d.groups.length === 0 ? (
        <EmptyState icon="sync" title="No recurring expenses yet" action={<Button onClick={c.addBill}>Add one</Button>} />
      ) : (
        d.groups.map((g) => (
          <Section key={g.kind} title={g.title} action={<span className="muted small">{formatMoney(g.monthly)} a month</span>}>
            <ul className="list">
              {g.items.map((item) => (
                <li key={item.id} className="list-row">
                  <div className="list-row__inner">
                    <button type="button" className="list-row__link" onClick={() => c.openBill(item.id)}>
                      <IconTile iconKey={item.iconKey} />
                      <span className="list-row__text">
                        <span className="list-row__title">
                          {item.name}
                          {item.status === 'paused' && <span className="tag">Paused</span>}
                          {item.isManual && <span className="tag tag--muted">Added by you</span>}
                        </span>
                        <span className="list-row__subtitle">{item.detailLine}</span>
                        <span className="list-row__subtitle show-phone">{item.yearlyLine}</span>
                        {item.priceChangeLine && (
                          <span className="list-row__subtitle text-bad">
                            <Icon name="trending-up" size={14} /> {item.priceChangeLine}
                          </span>
                        )}
                      </span>
                      <span className="list-row__trailing muted small hide-phone">{item.yearlyLine}</span>
                    </button>
                    <IconButton icon="more-vert" label={`Actions for ${item.name}`} aria-haspopup="dialog" onClick={() => void c.openMenu(item)} />
                  </div>
                </li>
              ))}
            </ul>
          </Section>
        ))
      )}
    </>
  );
}

export function BillsRoute() {
  const [params] = useSearchParams();
  return <BillsPage c={useBillsController(params.get('view') ?? undefined)} />;
}

// ── Bill detail ───────────────────────────────────────────────────────────────

export function BillDetailPage({ c }: { c: BillDetailController }) {
  const d = c.state.data;
  return (
    <Page>
      <PageHeader title={d?.name ?? 'Bill'} eyebrow={d ? RECURRING_KIND_LABEL[d.kind] : 'Bill'} onBack={c.back} />
      <AsyncContent state={c.state} onRetry={c.reload} skeleton="cards">
        {(d) => (
          <>
            <Card className="detail-hero">
              <IconTile iconKey={d.iconKey} size={56} />
              <p className="detail-hero__amount">{d.amountLabel}</p>
              <p className="muted">{d.yearlyLabel}</p>
              <p className={d.nextLabel.startsWith('Overdue') ? 'text-bad' : ''}>{d.nextLabel}</p>
              {d.priceChangeLabel && (
                <p className="text-bad">
                  <Icon name="trending-up" size={16} /> {d.priceChangeLabel}
                </p>
              )}
              <dl className="details">
                <div>
                  <dt>Category</dt>
                  <dd>{d.categoryName}</dd>
                </div>
                <div>
                  <dt>Source</dt>
                  <dd>{d.sourceLabel}</dd>
                </div>
              </dl>
            </Card>
            <div className="button-row">
              {d.canMarkPaid && (
                <Button icon="check-circle-outline" onClick={() => void c.act('markPaid')}>
                  Mark next payment paid
                </Button>
              )}
              {!d.isManual &&
                (d.isPaused ? (
                  <Button variant="secondary" icon="play-circle-outline" onClick={() => void c.act('resume')}>
                    Resume tracking
                  </Button>
                ) : (
                  <Button variant="secondary" icon="pause-circle-outline" onClick={() => void c.act('pause')}>
                    Pause tracking
                  </Button>
                ))}
              {d.isManual && (
                <>
                  <Button variant="secondary" icon="edit" onClick={() => void c.act('edit')}>
                    Edit
                  </Button>
                  <Button variant="danger" icon="delete-outline" onClick={() => void c.act('delete')}>
                    Delete
                  </Button>
                </>
              )}
            </div>
            <Section title="Payments">
              {d.history.length ? (
                <List>
                  {d.history.map((p) => (
                    <ListRow key={p.transactionId} icon="receipt" title={p.dateLabel} trailing={<Amount value={p.amount} signed />} onClick={() => c.openTransaction(p.transactionId)} chevron />
                  ))}
                </List>
              ) : (
                <EmptyState icon="receipt-long" title={d.isManual ? 'Payments you add yourself aren’t matched to bank transactions.' : 'No payments matched yet'} />
              )}
            </Section>
          </>
        )}
      </AsyncContent>
    </Page>
  );
}

export function BillDetailRoute() {
  const { id = '' } = useParams();
  return <BillDetailPage c={useBillDetailController(id)} />;
}

// ── Bill form ─────────────────────────────────────────────────────────────────

export function BillFormPage({ c }: { c: BillFormController }) {
  const e = c.fieldErrors;
  const title = c.isEditing ? 'Edit recurring expense' : 'Add a recurring expense';
  return (
    <Page width="narrow">
      <PageHeader title={title} onBack={c.back} subtitle="Rent paid by cheque, a yearly membership: anything your bank can’t see." />
      <AsyncContent state={c.state} onRetry={c.reload} skeleton="none">
        {(options) => (
          <Form onSubmit={c.save} errors={e} label={title}>
            <TextField name="name" label="Name" value={c.name} onChange={c.setName} error={e.name} autoComplete="off" />
            <MoneyField name="amount" label="Amount" value={c.amount} onChange={c.setAmount} error={e.amount} />
            <fieldset className={e.kind ? 'fieldset field--error' : 'fieldset'}>
              <legend className="fieldset__legend">Kind</legend>
              <div className="radio-cards radio-cards--row">
                {options.kinds.map((k) => (
                  <label key={k} className={c.kind === k ? 'radio-card is-selected' : 'radio-card'}>
                    <input type="radio" name="kind" checked={c.kind === k} onChange={() => c.pickKind(k)} aria-invalid={e.kind ? true : undefined} />
                    <span className="radio-card__title">{RECURRING_KIND_LABEL[k]}</span>
                  </label>
                ))}
              </div>
              {e.kind && (
                <p className="field__error">
                  <Icon name="error-outline" size={16} />
                  {e.kind}
                </p>
              )}
            </fieldset>
            <div className="form__pair">
              <SelectField
                name="frequency"
                label="How often"
                value={c.frequency.code}
                options={options.frequencies.map((f) => ({ id: f.code, label: f.label }))}
                onChange={c.pickFrequency}
                error={e.frequency}
              />
              <DateField name="firstDue" label="Next payment" value={c.firstDue} onChange={c.pickFirstDue} error={e.firstDue} />
            </div>
            <SelectField
              name="category"
              label="Category"
              value={c.categoryId}
              options={options.categories.map((cat) => ({ id: cat.id, label: cat.name }))}
              onChange={c.pickCategory}
              placeholder="Choose a category"
              error={e.category}
            />
            <div className="form__actions">
              <Button variant="ghost" onClick={c.back}>
                Cancel
              </Button>
              <Button type="submit" busy={c.submitting}>
                {c.isEditing ? 'Save' : 'Add'}
              </Button>
            </div>
          </Form>
        )}
      </AsyncContent>
    </Page>
  );
}

export function BillFormRoute() {
  const [params] = useSearchParams();
  const id = params.get('id') ?? undefined;
  return <BillFormView key={id ?? 'new'} id={id} />;
}
const BillFormView = ({ id }: { id?: string }) => <BillFormPage c={useBillFormController(id)} />;
