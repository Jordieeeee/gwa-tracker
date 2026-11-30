// All charts are single-series: one hue (brand), recessive grid, hover tooltips,
// and a plain-text summary for screen readers. Colors are resolved per theme.
import {
  Bar, BarChart, Cell, CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { usePrefs } from '../lib/prefs.jsx';
import { formatGwa, formatTerm, shortTerm } from '../format.js';

const PALETTE = {
  light: { mark: '#203C34', fail: '#B94A48', soft: '#A8BBA5', grid: '#E9ECE6', axis: '#66736B', surface: '#FFFFFF', cursor: '#EFEEE7' },
  dark: { mark: '#A8BBA5', fail: '#E6928F', soft: '#668B79', grid: '#2A3A31', axis: '#A7B6AA', surface: '#1B2B23', cursor: '#22352B' },
};
export function useChartColors() {
  return PALETTE[usePrefs().resolvedTheme];
}

const tick = (c) => ({ fill: c.axis, fontSize: 12, fontFamily: 'inherit' });

function TooltipBox({ title, rows }) {
  return (
    <div className="rounded-md border border-line bg-surface px-3 py-2 text-xs shadow-pop">
      <p className="mb-1 font-medium text-ink">{title}</p>
      {rows.map(([k, v]) => (
        <p key={k} className="num flex justify-between gap-4 text-ink-2">
          <span>{k}</span>
          <span className="font-medium text-ink">{v}</span>
        </p>
      ))}
    </div>
  );
}

function Figure({ summary, height, children }) {
  return (
    <figure className="m-0">
      <div style={{ height }} className="w-full" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
      </div>
      <figcaption className="sr-only">{summary}</figcaption>
    </figure>
  );
}

// Y axis is reversed: 1.00 (best) at the top, so "up" reads as better.
export function TrendChart({ terms, height = 260 }) {
  const c = useChartColors();
  const data = terms.filter((t) => t.gwa !== null).map((t) => ({ ...t, label: shortTerm(t.academicYear, t.semester) }));
  const vals = data.map((d) => d.gwa);
  const lo = Math.max(1, Math.floor((Math.min(...vals) - 0.1) * 4) / 4);
  const hi = Math.min(5, Math.ceil((Math.max(...vals) + 0.1) * 4) / 4);
  const summary = `Semestral GWA by term: ${data.map((d) => `${formatTerm(d.academicYear, d.semester)} ${formatGwa(d.gwa)}`).join('; ')}.`;
  return (
    <Figure summary={summary} height={height}>
      <LineChart data={data} margin={{ top: 16, right: 16, bottom: 4, left: 0 }}>
        <CartesianGrid stroke={c.grid} vertical={false} />
        <XAxis dataKey="label" tick={tick(c)} tickLine={false} axisLine={{ stroke: c.grid }} interval="preserveStartEnd" />
        <YAxis
          reversed
          domain={[lo, hi]}
          ticks={Array.from({ length: Math.round((hi - lo) / 0.25) + 1 }, (_, i) => lo + i * 0.25)}
          tickFormatter={(v) => v.toFixed(2)}
          tick={tick(c)}
          tickLine={false}
          axisLine={false}
          width={40}
        />
        <Tooltip
          cursor={{ stroke: c.soft, strokeWidth: 1 }}
          content={({ active, payload }) =>
            active && payload?.length ? (
              <TooltipBox
                title={formatTerm(payload[0].payload.academicYear, payload[0].payload.semester)}
                rows={[
                  ['GWA', formatGwa(payload[0].payload.gwa)],
                  ['Counted units', payload[0].payload.gwaUnits],
                  ...(payload[0].payload.change !== null
                    ? [['Change', `${payload[0].payload.change > 0 ? '+' : payload[0].payload.change < 0 ? '−' : ''}${Math.abs(payload[0].payload.change).toFixed(4)}`]]
                    : []),
                ]}
              />
            ) : null
          }
        />
        <Line
          type="monotone"
          dataKey="gwa"
          stroke={c.mark}
          strokeWidth={2}
          dot={{ r: 4, fill: c.mark, stroke: c.surface, strokeWidth: 2 }}
          activeDot={{ r: 6, fill: c.mark, stroke: c.surface, strokeWidth: 2 }}
          isAnimationActive={false}
        />
      </LineChart>
    </Figure>
  );
}

// Horizontal bars: count of subject entries per numeric grade.
export function DistributionChart({ distribution, height }) {
  const c = useChartColors();
  const data = distribution.filter((d) => d.numeric);
  const total = data.reduce((n, d) => n + d.count, 0);
  const summary = `Grade distribution over ${total} numerically graded subjects: ${data.filter((d) => d.count).map((d) => `${d.mark}: ${d.count}`).join(', ')}.`;
  return (
    <Figure summary={summary} height={height ?? data.length * 26 + 16}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 32, bottom: 0, left: 0 }} barCategoryGap={4}>
        <XAxis type="number" hide allowDecimals={false} domain={[0, 'dataMax']} />
        <YAxis type="category" dataKey="mark" tick={{ ...tick(c), className: 'num' }} tickLine={false} axisLine={false} width={40} />
        <Tooltip
          cursor={{ fill: c.cursor }}
          content={({ active, payload }) =>
            active && payload?.length ? (
              <TooltipBox
                title={`Grade ${payload[0].payload.mark}`}
                rows={[
                  ['Subjects', payload[0].payload.count],
                  ['Share', total ? `${Math.round((payload[0].payload.count / total) * 100)}%` : '—'],
                ]}
              />
            ) : null
          }
        />
        <Bar dataKey="count" fill={c.mark} radius={[0, 4, 4, 0]} minPointSize={0} isAnimationActive={false}>
          {data.map((d) => <Cell key={d.mark} fill={Number(d.mark) >= 5 ? c.fail : c.mark} />)}
          <LabelList dataKey="count" position="right" formatter={(v) => (v ? v : '')} style={{ fill: c.axis, fontSize: 12 }} />
        </Bar>
      </BarChart>
    </Figure>
  );
}

// Grade bands: color reinforces the printed grade, never replaces it.
export function gradeTone(g) {
  if (g === null || g === undefined) return { bar: 'bg-line-strong', text: 'text-ink-2', label: 'Not numeric' };
  if (g >= 5) return { bar: 'bg-error', text: 'text-error', label: 'Failing' };
  if (g > 2.5) return { bar: 'bg-gold', text: 'text-gold-ink', label: 'Fair' };
  if (g > 1.75) return { bar: 'bg-muted-green', text: 'text-ink', label: 'Good' };
  return { bar: 'bg-brand', text: 'text-ink', label: 'Excellent' };
}

// Ranked subjects, best first. Bar length = position on the 5.00 → 1.00 scale
// (with a minimum so a 5.00 stays visible); the actual grade is always printed.
export function SubjectBars({ subjects, max = 10 }) {
  const rows = subjects.filter((x) => x.counted).slice(0, max);
  return (
    <ol className="space-y-2.5" aria-label="Subjects ranked from best to weakest grade">
      {rows.map((x) => {
        const t = gradeTone(x.numericValue);
        const pct = Math.max(7, ((5 - x.numericValue) / 4) * 100);
        return (
          <li key={x.code} className="grid grid-cols-[5.5rem_minmax(0,1fr)_3.25rem] items-center gap-3 text-sm">
            <span className="truncate font-medium text-ink" title={x.code}>{x.code}</span>
            <span className="h-2.5 rounded-full bg-subtle" aria-hidden="true">
              <span className={`block h-full rounded-full ${t.bar}`} style={{ width: `${pct}%` }} />
            </span>
            <span className={`num text-right font-semibold ${t.text}`}>
              {x.grade}
              {x.numericValue >= 5 && <span className="sr-only"> (failing)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
