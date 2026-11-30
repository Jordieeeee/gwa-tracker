import { Sparkles, TrendingUp, AlertTriangle, Circle } from 'lucide-react';
import { DistributionChart } from './charts.jsx';
import { EmptyState, cx } from './ui.jsx';

const KIND = {
  positive: [TrendingUp, 'text-success bg-success-soft'],
  attention: [AlertTriangle, 'text-warning bg-warning-soft'],
  neutral: [Circle, 'text-ink-2 bg-subtle'],
};

// Most important first: failing/incomplete marks, then the latest change, strongest subject, the rest.
const RANK = (i) =>
  /failing|incomplete|dropped/.test(i.text) ? 0 : /GWA (improved|rose|in .* was unchanged)/.test(i.text) ? 1 : /strongest/.test(i.text) ? 2 : i.kind === 'attention' ? 3 : 4;

export function InsightList({ insights, max = 3 }) {
  const list = [...insights].sort((a, b) => RANK(a) - RANK(b)).slice(0, max);
  if (!list.length) {
    return <EmptyState compact icon={Sparkles} title="No insights yet">Insights appear once graded subjects are saved.</EmptyState>;
  }
  return (
    <ul className="space-y-3">
      {list.map((i) => {
        const [Icon, tone] = KIND[i.kind] ?? KIND.neutral;
        return (
          <li key={i.text} className="flex items-start gap-3">
            <span className={cx('grid size-7 shrink-0 place-items-center rounded-lg', tone)}>
              <Icon aria-hidden="true" className={cx('size-3.5', i.kind === 'neutral' && 'size-2 fill-current')} strokeWidth={2} />
            </span>
            <p className="pt-1 text-sm leading-relaxed text-ink">{i.text}</p>
          </li>
        );
      })}
    </ul>
  );
}

// Compact empty state. The page's single onboarding action lives elsewhere
// (the header's Get started, or the Overview hero), so this has no button.
export function EmptyNote({ icon: Icon, art, title, children }) {
  return (
    <div className="glass flex items-center gap-4 rounded-2xl px-5 py-4">
      {art ?? (
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
          <Icon aria-hidden="true" className="size-5" strokeWidth={1.75} />
        </span>
      )}
      <div className="min-w-0">
        <p className="text-sm font-medium text-ink">{title}</p>
        {children && <p className="text-[13px] text-ink-2">{children}</p>}
      </div>
    </div>
  );
}

export function Distribution({ distribution }) {
  const other = distribution.filter((x) => !x.numeric && x.count > 0);
  const anyNumeric = distribution.some((x) => x.numeric && x.count > 0);
  return (
    <>
      {anyNumeric ? <DistributionChart distribution={distribution.filter((x) => !x.numeric || x.count > 0 || Number(x.mark) <= 3)} /> : <p className="text-sm text-ink-2">No numeric grades recorded.</p>}
      {other.length > 0 && (
        <p className="mt-3 border-t border-line pt-3 text-[13px] text-ink-2">
          Not numeric: {other.map((x) => `${x.mark} × ${x.count}`).join(', ')}
        </p>
      )}
    </>
  );
}
