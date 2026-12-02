import { Fragment } from 'react';
import { type ComparisonController, useComparisonController } from '../../../../src/controllers/comparisonController';
import {
  type Change,
  CHANGE_LABEL,
  changeBetween,
  type ComparisonData,
  type ComparisonOptions,
  comparisonMoney,
  formatChangeAmount,
  formatChangePercent,
  highlightLabel,
  isHighlighted,
  totalsOf,
  visibleRows,
} from '../../../../src/models/comparison';
import { AsyncContent } from '../../ui/AsyncContent';
import { Button, IconButton } from '../../ui/Button';
import { Checkbox, Switch } from '../../ui/fields';
import { Icon, IconTile } from '../../ui/Icon';
import { Modal } from '../../ui/Modal';
import { Card, EmptyState, Page, PageHeader } from '../../ui/page';
import { SegmentedControl } from '../../ui/SegmentedControl';

/** Monthly Comparison: spending by category in two months, as a table you can customize and export. */

function ChangeCell({ change, o }: { change: Change; o: ComparisonOptions }) {
  const highlighted = o.showStatusColors && isHighlighted(change, o);
  const cls = ['change-cell', highlighted && `change-cell--${change.direction}`].filter(Boolean).join(' ');
  const percent = formatChangePercent(change, o);
  return (
    <span className={cls}>
      {o.showArrows && change.direction !== 'none' && <Icon name={change.direction === 'up' ? 'arrow-upward' : 'arrow-downward'} size={16} />}
      {o.showDollarChange && <span>{formatChangeAmount(change.amount, o)}</span>}
      {o.showPercentChange && percent && <span className="muted">{percent}</span>}
      {o.showTextLabels && <span className="visually-hidden-mobile small">{CHANGE_LABEL[change.direction]}</span>}
    </span>
  );
}

function ComparisonTable({ data, c }: { data: ComparisonData; c: ComparisonController }) {
  const o = c.options;
  const rows = visibleRows(data, o);
  const totals = totalsOf(rows);
  const totalChange = changeBetween(totals.a, totals.b);
  const showChange = o.showDollarChange || o.showPercentChange || o.showArrows || o.showTextLabels;
  if (rows.length === 0) return <EmptyState icon="compare-arrows" title="No spending in either month" />;
  return (
    <div className={`table-wrap table-wrap--${o.density}`}>
      <table className="table">
        <caption className="visually-hidden">
          Spending by category, {data.periodA.label} compared with {data.periodB.label}
        </caption>
        <thead>
          <tr>
            <th scope="col">Category</th>
            <th scope="col" className="num">
              {data.periodA.shortLabel}
            </th>
            <th scope="col" className="num">
              {data.periodB.shortLabel}
            </th>
            {showChange && (
              <th scope="col" className="num">
                Change
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const open = o.expandableRows && c.expanded.has(r.categoryId);
            return (
              <Fragment key={r.categoryId}>
                <tr>
                  <th scope="row">
                    <span className="table__category">
                      {o.expandableRows && r.merchants.length > 0 ? (
                        <button type="button" className="expander" aria-expanded={open} onClick={() => c.toggleRow(r.categoryId)}>
                          <Icon name={open ? 'expand-less' : 'expand-more'} size={20} />
                          <span className="visually-hidden">{open ? 'Hide' : 'Show'} merchants for </span>
                        </button>
                      ) : (
                        <span className="expander-spacer" />
                      )}
                      <IconTile iconKey={r.iconKey} size={28} />
                      {r.name}
                    </span>
                  </th>
                  <td className="num" data-label={data.periodA.shortLabel}>
                    {comparisonMoney(r.a, o)}
                  </td>
                  <td className="num" data-label={data.periodB.shortLabel}>
                    {comparisonMoney(r.b, o)}
                  </td>
                  {showChange && (
                    <td className="num" data-label="Change">
                      <ChangeCell change={changeBetween(r.a, r.b)} o={o} />
                    </td>
                  )}
                </tr>
                {open &&
                  r.merchants.map((m) => (
                    <tr key={`${r.categoryId}-${m.name}`} className="table__sub">
                      <th scope="row">{m.name}</th>
                      <td className="num" data-label={data.periodA.shortLabel}>
                        {comparisonMoney(m.a, o)}
                      </td>
                      <td className="num" data-label={data.periodB.shortLabel}>
                        {comparisonMoney(m.b, o)}
                      </td>
                      {showChange && (
                        <td className="num" data-label="Change">
                          <ChangeCell change={changeBetween(m.a, m.b)} o={o} />
                        </td>
                      )}
                    </tr>
                  ))}
              </Fragment>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            <td className="num" data-label={data.periodA.shortLabel}>
              {comparisonMoney(totals.a, o)}
            </td>
            <td className="num" data-label={data.periodB.shortLabel}>
              {comparisonMoney(totals.b, o)}
            </td>
            {showChange && (
              <td className="num" data-label="Change">
                <ChangeCell change={totalChange} o={o} />
              </td>
            )}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function Summary({ data, o }: { data: ComparisonData; o: ComparisonOptions }) {
  const totals = totalsOf(visibleRows(data, o));
  const change = changeBetween(totals.a, totals.b);
  const percent = formatChangePercent(change, o);
  return (
    <div className="stat-row">
      <Card>
        <p className="eyebrow">{data.periodA.label}</p>
        <p className="stat__value">{comparisonMoney(totals.a, o)}</p>
      </Card>
      <Card>
        <p className="eyebrow">{data.periodB.label}</p>
        <p className="stat__value">{comparisonMoney(totals.b, o)}</p>
      </Card>
      <Card className={['summary-change', o.showStatusColors && `summary-change--${change.direction}`, o.summaryPatterns && 'summary-change--pattern'].filter(Boolean).join(' ')}>
        <p className="eyebrow">Change</p>
        <p className="stat__value">
          {formatChangeAmount(change.amount, o)} {percent && <span className="small">({percent})</span>}
        </p>
        <p className="small">{CHANGE_LABEL[change.direction]}</p>
      </Card>
    </div>
  );
}

function CustomizePanel({ c }: { c: ComparisonController }) {
  const d = c.draft!;
  const set = (patch: Partial<ComparisonOptions>) => c.updateDraft(patch);
  const chosen = (id: string) => !d.categoryIds || d.categoryIds.includes(id);
  return (
    <Modal
      title="Customize"
      kind="panel"
      onClose={c.cancelCustomize}
      footer={
        <>
          <Button variant="ghost" onClick={c.resetDraft}>
            Reset
          </Button>
          <span className="spacer" />
          <Button variant="secondary" onClick={c.cancelCustomize}>
            Cancel
          </Button>
          <Button onClick={() => void c.applyCustomize()} disabled={!!c.draftProblem}>
            Apply changes
          </Button>
        </>
      }
    >
      <SegmentedControl label="Customize" options={['Data', 'Visual']} selected={c.tab === 'data' ? 0 : 1} onSelect={(i) => c.setTab(i === 0 ? 'data' : 'visual')} block />
      {c.draftProblem && (
        <p className="field__error" role="alert">
          <Icon name="error-outline" size={16} />
          {c.draftProblem}
        </p>
      )}
      {c.tab === 'data' ? (
        <div className="stack">
          <fieldset className="fieldset">
            <legend className="fieldset__legend">Categories</legend>
            <Button variant="link" onClick={c.selectAllCategories}>
              Select all
            </Button>
            <div className="checkbox-list">
              {c.offeredCategories.map((r) => (
                <Checkbox key={r.categoryId} label={r.name} checked={chosen(r.categoryId)} onChange={() => c.toggleDraftCategory(r.categoryId)} />
              ))}
            </div>
          </fieldset>
          <Switch label="Show categories with no spending" checked={d.showEmpty} onChange={(v) => set({ showEmpty: v })} />
          <Switch label="Dollar change" checked={d.showDollarChange} onChange={(v) => set({ showDollarChange: v })} />
          <Switch label="Percent change" checked={d.showPercentChange} onChange={(v) => set({ showPercentChange: v })} />
          <Switch label="Expand a category to see its merchants" checked={d.expandableRows} onChange={(v) => set({ expandableRows: v })} />
          <Switch label="Show cents" checked={d.decimals === 2} onChange={(v) => set({ decimals: v ? 2 : 0 })} />
          <Switch label="Negative amounts in parentheses" checked={d.negativeInParentheses} onChange={(v) => set({ negativeInParentheses: v })} />
        </div>
      ) : (
        <div className="stack">
          <Switch label="Title" checked={d.showTitle} onChange={(v) => set({ showTitle: v })} />
          <Switch label="Period" checked={d.showPeriod} onChange={(v) => set({ showPeriod: v })} />
          <Switch label="Summary cards" checked={d.showSummary} onChange={(v) => set({ showSummary: v })} />
          <Switch label="Compact rows" checked={d.density === 'compact'} onChange={(v) => set({ density: v ? 'compact' : 'comfortable' })} />
          <Switch label="Arrows" checked={d.showArrows} onChange={(v) => set({ showArrows: v })} />
          <Switch label="Text labels (Up / Down)" checked={d.showTextLabels} onChange={(v) => set({ showTextLabels: v })} />
          <Switch label="Status colors" checked={d.showStatusColors} onChange={(v) => set({ showStatusColors: v })} />
          <Switch label="Patterns on the change card" checked={d.summaryPatterns} onChange={(v) => set({ summaryPatterns: v })} />
          <button type="button" className="setting-button" onClick={() => void c.pickHighlight()} aria-haspopup="dialog">
            <Icon name="highlight" />
            <span className="setting-button__title">Highlight changes over</span>
            <span className="muted">{highlightLabel(d.highlightPercent)}</span>
            <Icon name="chevron-right" />
          </button>
        </div>
      )}
    </Modal>
  );
}

export function ComparisonPage({ c }: { c: ComparisonController }) {
  const o = c.options;
  const d = c.data.state.data;
  return (
    <Page width="wide">
      <PageHeader
        title="Monthly Comparison"
        eyebrow="Tools"
        subtitle={o.showPeriod && d ? `${d.periodA.label} vs ${d.periodB.label}` : undefined}
        actions={
          <>
            <Button variant="secondary" icon="tune" onClick={() => c.openCustomize()}>
              Customize
            </Button>
            <Button variant="secondary" icon="table-view" onClick={() => void c.download('csv')}>
              CSV
            </Button>
            <Button variant="secondary" icon="print" onClick={() => void c.download('pdf')}>
              PDF
            </Button>
          </>
        }
      />
      <Card className="period-picker">
        <div className="period-picker__fields">
          <button type="button" className="period" onClick={() => void c.pickPeriod('a')} aria-haspopup="dialog">
            <span className="eyebrow">Period A</span>
            <span className="period__value">{c.pickedLabels.a}</span>
          </button>
          <IconButton icon="swap-horiz" label="Swap periods" onClick={c.swap} />
          <button type="button" className="period" onClick={() => void c.pickPeriod('b')} aria-haspopup="dialog">
            <span className="eyebrow">Period B</span>
            <span className="period__value">{c.pickedLabels.b}</span>
          </button>
        </div>
        <div className="period-picker__actions">
          <Button onClick={c.compare} disabled={!c.canCompare}>
            Compare
          </Button>
          <Button variant="ghost" icon={o.density === 'compact' ? 'density-medium' : 'density-small'} onClick={() => void c.toggleDensity()}>
            {o.density === 'compact' ? 'Comfortable' : 'Compact'}
          </Button>
        </div>
        <p className="muted small">Categories: {c.categoriesLabel}</p>
      </Card>
      <AsyncContent state={c.data.state} onRetry={c.data.reload}>
        {(data) => (
          <>
            {o.showTitle && <h2 className="section__title">Spending by category</h2>}
            {o.showSummary && <Summary data={data} o={o} />}
            <ComparisonTable data={data} c={c} />
          </>
        )}
      </AsyncContent>
      {c.draft && <CustomizePanel c={c} />}
    </Page>
  );
}

export const ComparisonRoute = () => <ComparisonPage c={useComparisonController()} />;
