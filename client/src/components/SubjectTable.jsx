// Subject-by-subject breakdown. `weighted` / `counted` come from the API's
// record detail; without them (detail fetch failed) those columns show "—".
// Marks that make a semester "Has Deficiency" (from the grade scale's is_deficiency flag).
const DEFICIENCY = { '5.00': 'Failing', INC: 'Incomplete', DRP: 'Dropped' };

export default function SubjectTable({ subjects }) {
  const hasBreakdown = subjects.some((s) => 'counted' in s);
  const total = subjects.reduce((n, s) => n + (s.weighted ?? 0), 0);
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[28rem] text-left text-sm">
        <caption className="sr-only">Subjects, units, grades and weighted grade values</caption>
        <thead className="border-y border-line bg-subtle/60 text-xs text-ink-2">
          <tr>
            <th scope="col" className="px-5 py-2 font-medium">Subject</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Units</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Grade</th>
            <th scope="col" className="px-5 py-2 text-right font-medium">Grade × units</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {subjects.map((s) => (
            <tr key={s.code} className={s.isDeficiency ? 'bg-error-soft/70' : undefined}>
              <td className={`px-5 py-2.5 ${s.isDeficiency ? 'border-l-2 border-error' : ''}`}>
                <span className="font-medium text-ink">{s.code}</span>
                {s.isDeficiency && (
                  <span className="ml-2 inline-flex items-center rounded-md border border-error/30 bg-surface/70 px-1.5 py-px text-[11px] font-medium text-error">
                    {DEFICIENCY[s.grade] ?? 'Deficiency'}
                  </span>
                )}
                {hasBreakdown && !s.counted && !s.isDeficiency && (
                  <span className="ml-2 text-xs text-ink-3">{s.excludedByRule ? 'Excluded from GWA' : 'Not counted'}</span>
                )}
                {s.isDeficiency && !s.counted && <span className="ml-2 text-xs text-ink-3">Not counted</span>}
              </td>
              <td className="num px-3 py-2.5 text-right">{s.units}</td>
              <td className={`num px-3 py-2.5 text-right ${s.isDeficiency ? 'font-semibold text-error' : ''}`}>{s.grade}</td>
              <td className="num px-5 py-2.5 text-right text-ink-2">{s.weighted != null ? s.weighted.toFixed(2) : '—'}</td>
            </tr>
          ))}
        </tbody>
        {hasBreakdown && (
          <tfoot className="border-t border-line-strong text-sm">
            <tr>
              <th scope="row" className="px-5 py-2.5 text-left font-medium text-ink-2">Total of counted subjects</th>
              <td className="num px-3 py-2.5 text-right font-medium">{subjects.filter((s) => s.counted).reduce((n, s) => n + s.units, 0)}</td>
              <td />
              <td className="num px-5 py-2.5 text-right font-medium">{total.toFixed(2)}</td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
