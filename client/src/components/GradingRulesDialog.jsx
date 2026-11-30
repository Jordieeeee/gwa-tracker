import { api } from '../api.js';
import { useApi } from '../lib/useApi.js';
import { ErrorState, Modal, Skeleton } from './ui.jsx';

// Read from the server configuration, so the UI never hardcodes the rules.
export default function GradingRulesDialog({ open, onOpenChange }) {
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Grading rules" description="Provisional, not official university policy.">
      {open && <Rules />}
    </Modal>
  );
}

function Rules() {
  const rules = useApi(() => api.standingRules(), []);
  const scale = useApi(() => api.gradeScale(), []);
  const err = rules.error || scale.error;
  if (err) return <div className="mt-4"><ErrorState error={err} onRetry={() => { rules.reload(); scale.reload(); }} /></div>;
  if (!rules.data || !scale.data) return <Skeleton className="mt-4 h-32" />;
  const d = rules.data.deansList;
  const notCounted = scale.data.filter((g) => !g.countsInGwa).map((g) => g.mark);
  const rows = [
    ['GWA', 'Σ(grade × units) ÷ Σ counted units'],
    ['Grades', scale.data.filter((g) => g.countsInGwa).map((g) => g.mark).join(' · ')],
    ['Not counted', [...notCounted, ...rules.data.excludedFromGwaPrefixes.map((p) => `${p} subjects`)].join(', ')],
    ["Dean's List", `GWA ≤ ${d.maxGwa.toFixed(2)}, no grade above ${d.worstGradeAllowed.toFixed(2)}, ≥ ${d.minUnits} units, no 5.00/INC/DRP`],
  ];
  return (
    <dl className="mt-4 divide-y divide-line rounded-xl border border-line text-[13px]">
      {rows.map(([k, v]) => (
        <div key={k} className="grid grid-cols-[6.5rem_1fr] gap-3 px-4 py-2.5">
          <dt className="text-ink-2">{k}</dt>
          <dd className="num text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
