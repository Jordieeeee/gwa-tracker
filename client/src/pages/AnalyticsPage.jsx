import { useEffect, useState } from 'react';
import { FilterX, Trophy, TrendingUp, ChartLine, UserRound } from 'lucide-react';
import { api } from '../api.js';
import { useApi } from '../lib/useApi.js';
import { usePrefs } from '../lib/prefs.jsx';
import { SEMESTERS, SEMESTER_LABELS } from '../../../shared/constants.js';
import { Button, Card, Change, EmptyState, ErrorState, Metric, PageHeader, Select, Skeleton, cx } from '../components/ui.jsx';
import { TrendChart, SubjectBars } from '../components/charts.jsx';
import { Distribution, InsightList, EmptyNote } from '../components/analytics.jsx';
import { formatGwa, formatTerm, plural } from '../format.js';

const ALL = 'all';

export default function AnalyticsPage() {
  const { prefs, profiles, reloadProfiles } = usePrefs();
  const profile = prefs.profile;
  const [academicYear, setAcademicYear] = useState(ALL);
  const [semester, setSemester] = useState(ALL);
  useEffect(() => { setAcademicYear(ALL); setSemester(ALL); }, [profile]);

  const ay = academicYear === ALL ? undefined : academicYear;
  const sem = semester === ALL ? undefined : semester;
  const q = useApi(profile ? () => api.analytics({ profile, academicYear: ay, semester: sem }) : null, [profile, ay, sem]);
  const d = q.data;
  const filtered = ay || sem;
  const clear = () => { setAcademicYear(ALL); setSemester(ALL); };
  const years = d?.academicYears ?? [];
  const scope = filtered ? [sem && SEMESTER_LABELS[sem], ay && `AY ${ay}`].filter(Boolean).join(', ') : 'All semesters';

  const filters = profile && (
    <div role="group" aria-label="Filters" className="flex flex-wrap items-center gap-2">
      <Select ariaLabel="Academic year" size="sm" className="w-40" value={academicYear} onValueChange={setAcademicYear}
        options={[{ value: ALL, label: 'All years' }, ...years.map((y) => ({ value: y, label: `AY ${y}` }))]} />
      <Select ariaLabel="Semester" size="sm" className="w-40" value={semester} onValueChange={setSemester}
        options={[{ value: ALL, label: 'All semesters' }, ...SEMESTERS.map((s) => ({ value: s, label: SEMESTER_LABELS[s] }))]} />
      {filtered && <Button variant="ghost" size="sm" onClick={clear}><FilterX aria-hidden="true" className="size-3.5" /> Clear</Button>}
    </div>
  );

  let body;
  if (!profile) body = profiles.status === 'error' ? <ErrorState error={profiles.error} onRetry={reloadProfiles} />
    : <EmptyNote icon={UserRound} title="No profile selected">{profiles.list.length ? 'Choose a nickname at the top.' : 'Analytics appear after your first saved semester.'}</EmptyNote>;
  else if (q.status === 'error') body = <ErrorState error={q.error} onRetry={q.reload} />;
  else if (!d) body = <LoadingGrid />;
  else if (d.summary.termCount === 0) {
    body = filtered ? (
      <Card><EmptyState compact icon={FilterX} title="No semesters match" action={<Button variant="secondary" onClick={clear}>Clear filters</Button>} /></Card>
    ) : <EmptyNote icon={ChartLine} title={`No semesters for ${profile} yet`}>Charts appear after the first save.</EmptyNote>;
  } else body = <Report d={d} stale={q.status === 'loading'} />;

  return (
    <>
      <PageHeader title="Performance Analytics" subtitle={profile && d ? `${scope} · ${plural(d.summary.termCount, 'semester')}` : undefined} actions={filters} />
      {body}
    </>
  );
}

function LoadingGrid() {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">Loading analytics…</span>
      <div className="grid gap-4 sm:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28" />)}</div>
      <Skeleton className="h-72" />
    </div>
  );
}

function Report({ d, stale }) {
  const s = d.summary;
  const graded = d.terms.filter((t) => t.gwa !== null).length;
  const counted = d.subjects.filter((x) => x.counted);
  const numericCount = d.distribution.filter((x) => x.numeric).reduce((n, x) => n + x.count, 0);

  return (
    <div className={cx('space-y-6 transition-opacity duration-200', stale && 'opacity-60')} aria-busy={stale}>
      <section aria-label="Key metrics" className="grid gap-3 sm:grid-cols-2 sm:gap-4">
        <Metric featured icon={Trophy} label="Best semester GWA" value={formatGwa(s.bestTerm?.gwa)}>
          {s.bestTerm && formatTerm(s.bestTerm.academicYear, s.bestTerm.semester)}
        </Metric>
        <Metric icon={TrendingUp} label="GWA change" value={s.latestTerm?.change == null ? '—' : <span className="font-sans text-2xl"><Change value={s.latestTerm.change} /></span>}
          info="Latest semester in the selection vs the semester before it. Negative is an improvement.">
          {s.latestTerm?.change == null ? 'Needs two graded semesters' : formatTerm(s.latestTerm.academicYear, s.latestTerm.semester)}
        </Metric>
      </section>

      <Card title="Semestral GWA trend" subtitle="Higher on the chart is better (lower GWA)">
        {graded >= 2 ? <TrendChart terms={d.terms} height={260} /> : (
          <p className="rounded-xl border border-dashed border-line-strong px-4 py-5 text-center text-[13px] text-ink-2">
            {graded === 1 ? `Only one graded semester in this selection (${formatGwa(d.terms.find((t) => t.gwa !== null).gwa)}). A trend needs at least two.` : 'No computable GWA in this selection.'}
          </p>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Subject performance" subtitle={`${counted.length > 10 ? `Top 10 of ${counted.length}` : 'Best first'} · lower grade is better`}>
          {counted.length === 0 ? <p className="text-sm text-ink-2">No counted subjects.</p> : (
            <>
              <SubjectBars subjects={d.subjects} />
              <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3 text-[11px] text-ink-3">
                <Legend cls="bg-brand" t="1.00–1.75" /><Legend cls="bg-muted-green" t="2.00–2.50" /><Legend cls="bg-gold" t="2.75–3.00" /><Legend cls="bg-error" t="5.00 failing" />
              </p>
            </>
          )}
        </Card>
        <Card title="Grade distribution" subtitle={plural(numericCount, 'graded subject')}>
          <Distribution distribution={d.distribution} />
        </Card>
      </div>

      <Card title="Insights">
        <InsightList insights={d.insights} max={3} />
      </Card>
    </div>
  );
}

function Legend({ cls, t }) {
  return <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className={`size-2 rounded-full ${cls}`} />{t}</span>;
}
