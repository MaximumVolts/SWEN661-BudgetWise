import type { CashFlowChartData } from '../../../src/models/cashFlow';
import type { SpendChartData } from '../../../src/models/dashboard';
import { compactMoney, formatMoney } from '../../../src/models/money';
import type { BarDatum } from '../../../src/models/spending';
import { useElementWidth } from '../hooks/useElementWidth';
import { useDisplay } from '../state/PreferencesContext';

/**
 * Charts, drawn in SVG at their real width. Each is one image for screen readers, named with what
 * it shows; the numbers are also in the page's text, so nothing is only in a chart.
 */

const PAD = { top: 20, right: 12, bottom: 28, left: 12 };

/** Bars (spending by week or month). [highlighted]: the current one, in lime with an outline. */
export function BarChart({ bars, highlighted, label, height = 180 }: { bars: BarDatum[]; highlighted?: number; label: string; height?: number }) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const { preferences } = useDisplay();
  const max = Math.max(1, ...bars.map((b) => b.value));
  const inner = { w: width - PAD.left - PAD.right, h: height - PAD.top - PAD.bottom };
  const slot = bars.length ? inner.w / bars.length : inner.w;
  const barWidth = Math.min(48, slot * 0.62);
  const summary = `${label}: ${bars.map((b) => [b.semanticLabel ?? b.label, formatMoney(b.value, 0)].filter(Boolean).join(' ')).join(', ')}`;
  return (
    <div ref={ref} className="chart">
      <svg width={width} height={height} role="img" aria-label={summary}>
        <line x1={PAD.left} x2={width - PAD.right} y1={PAD.top + inner.h} y2={PAD.top + inner.h} className="chart__axis" />
        {bars.map((b, i) => {
          const h = (b.value / max) * inner.h;
          const x = PAD.left + slot * i + (slot - barWidth) / 2;
          const y = PAD.top + inner.h - h;
          const current = i === highlighted;
          return (
            <g key={i}>
              <rect x={x} y={y} width={barWidth} height={Math.max(h, b.value > 0 ? 2 : 0)} rx={6} className={current ? 'chart__bar chart__bar--current' : 'chart__bar'} />
              {preferences.showChartValues && b.value > 0 && (
                <text x={x + barWidth / 2} y={y - 6} textAnchor="middle" className="chart__value">
                  {compactMoney(b.value)}
                </text>
              )}
              {b.label && (
                <text x={x + barWidth / 2} y={height - 8} textAnchor="middle" className="chart__label">
                  {b.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

const linePath = (points: [number, number][]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

/**
 * This period's spending so far (solid, with an area), where it's heading (dashed) and the previous
 * period (light), on one scale.
 */
export function SpendChart({ chart, label, height = 160 }: { chart: SpendChartData; label: string; height?: number }) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const days = Math.max(chart.actual.length + chart.projected.length, chart.previous.length, 2);
  const max = Math.max(1, ...chart.actual, ...chart.projected, ...chart.previous);
  const pad = { top: 12, right: 8, bottom: 8, left: 8 };
  const x = (i: number) => pad.left + (i / (days - 1)) * (width - pad.left - pad.right);
  const y = (v: number) => pad.top + (1 - v / max) * (height - pad.top - pad.bottom);
  const actual = chart.actual.map((v, i): [number, number] => [x(i), y(v)]);
  const last = actual.at(-1);
  const projected = last ? [last, ...chart.projected.map((v, i): [number, number] => [x(chart.actual.length + i), y(v)])] : [];
  const previous = chart.previous.map((v, i): [number, number] => [x(i), y(v)]);
  const area = actual.length > 1 ? `${linePath(actual)} L${last![0]},${y(0)} L${actual[0][0]},${y(0)} Z` : '';
  return (
    <div ref={ref} className="chart">
      <svg width={width} height={height} role="img" aria-label={label}>
        {previous.length > 1 && <path d={linePath(previous)} className="chart__line chart__line--previous" />}
        {area && <path d={area} className="chart__area" />}
        {actual.length > 1 && <path d={linePath(actual)} className="chart__line" />}
        {projected.length > 1 && <path d={linePath(projected)} className="chart__line chart__line--projected" />}
        {last && <circle cx={last[0]} cy={last[1]} r={5} className="chart__dot" />}
      </svg>
    </div>
  );
}

/** The projected cash balance, with gridlines and the lowest point marked. */
export function CashFlowChart({ chart, label, height = 220 }: { chart: CashFlowChartData; label: string; height?: number }) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const { preferences } = useDisplay();
  const pad = { top: 24, right: 16, bottom: 28, left: 48 };
  const values = chart.values;
  const lo = Math.min(...values, ...chart.gridValues);
  const hi = Math.max(...values, ...chart.gridValues);
  const span = hi - lo || 1;
  const x = (i: number) => pad.left + (values.length > 1 ? i / (values.length - 1) : 0) * (width - pad.left - pad.right);
  const y = (v: number) => pad.top + (1 - (v - lo) / span) * (height - pad.top - pad.bottom);
  const points = values.map((v, i): [number, number] => [x(i), y(v)]);
  const low = chart.lowIndex !== undefined ? points[chart.lowIndex] : undefined;
  const end = points.at(-1);
  return (
    <div ref={ref} className="chart">
      <svg width={width} height={height} role="img" aria-label={label}>
        {chart.gridValues.map((g) => (
          <g key={g}>
            <line x1={pad.left} x2={width - pad.right} y1={y(g)} y2={y(g)} className="chart__grid" />
            <text x={pad.left - 6} y={y(g) + 4} textAnchor="end" className="chart__label">
              {compactMoney(g)}
            </text>
          </g>
        ))}
        {points.length > 1 && <path d={linePath(points)} className="chart__line" />}
        {low && (
          <g>
            <circle cx={low[0]} cy={low[1]} r={5} className="chart__dot chart__dot--low" />
            {preferences.showChartValues && chart.lowLabel && (
              // Above the point when it's low on the chart, so it never sits on the date labels.
              <text x={Math.min(Math.max(low[0], pad.left + 40), width - pad.right - 40)} y={low[1] > height / 2 ? low[1] - 12 : low[1] + 20} textAnchor="middle" className="chart__value">
                {chart.lowLabel}
              </text>
            )}
          </g>
        )}
        {end && preferences.showChartValues && chart.endLabel && (
          <text x={end[0]} y={end[1] - 10} textAnchor="end" className="chart__value">
            {chart.endLabel}
          </text>
        )}
        {chart.xLabels.map((l, i) => (
          <text
            key={`${l}-${i}`}
            x={pad.left + (chart.xLabels.length > 1 ? i / (chart.xLabels.length - 1) : 0) * (width - pad.left - pad.right)}
            y={height - 8}
            textAnchor={i === 0 ? 'start' : i === chart.xLabels.length - 1 ? 'end' : 'middle'}
            className="chart__label"
          >
            {l}
          </text>
        ))}
      </svg>
    </div>
  );
}
