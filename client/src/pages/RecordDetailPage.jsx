import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, AlertTriangle, FileQuestion, History } from 'lucide-react';
import { api } from '../api.js';
import { useApi } from '../lib/useApi.js';
import { Card, EmptyState, ErrorState, ButtonLink, Skeleton } from '../components/ui.jsx';
import StandingBadge from '../components/StandingBadge.jsx';
import SubjectTable from '../components/SubjectTable.jsx';
import { formatDate, formatGwa, formatTerm, plural } from '../format.js';

const Back = () => (
  <Link to="/records" className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-ink">
    <ArrowLeft aria-hidden="true" className="size-4" /> Back to Records
  </Link>
);

export default function RecordDetailPage() {
  const { id } = useParams();
  const q = useApi(() => api.getRecord(id), [id]);

  if (q.status === 'loading') {
    return (
      <div role="status">
        <span className="sr-only">Loading record…</span>
        <Back />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]"><Skeleton className="h-80" /><Skeleton className="h-80" /></div>
      </div>
    );
  }
  if (q.status === 'error') {
    const missing = q.error.status === 404 || q.error.status === 400;
    return (
      <>
        <Back />
        {missing ? (
          <EmptyState icon={FileQuestion} title="Record not found" action={<ButtonLink to="/records" variant="secondary">Records</ButtonLink>}>
            Check the link and try again.
          </EmptyState>
        ) : <ErrorState error={q.error} onRetry={q.reload} />}
      </>
    );
  }

  const r = q.data;
  return (
    <>
      <Back />
      {!r.isActiveRevision && (
        <div className="mb-6 flex items-start gap-2 rounded-lg border border-line-strong bg-subtle px-4 py-3 text-sm text-ink">
          <History aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ink-2" />
          Superseded: this semester was saved again later, and the later save is used in analytics.
        </div>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <Card glass>
          <p className="text-xs font-medium tracking-[0.14em] text-gold-ink uppercase">{r.studentAlias}</p>
          <h1 className="mt-2 text-lg font-semibold text-ink">{formatTerm(r.academicYear, r.semester)}</h1>
          <p className="num mt-6 font-serif text-6xl leading-none text-ink">{formatGwa(r.gwa)}</p>
          <p className="mt-2 text-[13px] text-ink-2">Semestral GWA</p>
          <dl className="mt-6 divide-y divide-line border-y border-line text-sm">
            {[
              ['Counted units', r.gwaUnits],
              ['Total units', r.totalUnits],
              ['Subjects', r.subjects.length],
              ['Recorded', formatDate(r.createdAt)],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2.5">
                <dt className="text-ink-2">{k}</dt>
                <dd className="num text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-5">
            <p className="flex items-center gap-2 text-sm text-ink-2">Standing <StandingBadge standing={r.standing} /></p>
            {r.reasons?.length > 0 && (
              <ul className="mt-3 space-y-1 text-[13px] text-ink">
                {r.reasons.map((x) => {
                  const bad = /disqualifies/.test(x);
                  return (
                    <li key={x} className={bad ? 'flex items-start gap-2 rounded-lg border border-error/25 bg-error-soft px-3 py-2 text-ink' : 'flex gap-2'}>
                      {bad ? <AlertTriangle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-error" /> : <span aria-hidden="true" className="text-ink-3">–</span>}
                      {x}
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="mt-3 text-xs text-ink-3">Indicative only. Official standing follows university policy.</p>
          </div>
        </Card>
        <Card title="Subjects" description={plural(r.subjects.length, 'subject')} bodyClassName="p-0 pt-3">
          <SubjectTable subjects={r.subjects} />

        </Card>
      </div>
    </>
  );
}
