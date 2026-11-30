import { Link } from 'react-router-dom';
import { ArrowRight, Calculator, Award, Layers, CalendarRange, Sigma, UserRound, BookOpen, ChartLine } from 'lucide-react';
import { api } from '../api.js';
import { useApi } from '../lib/useApi.js';
import { usePrefs } from '../lib/prefs.jsx';
import { ButtonLink, Card, Change, ErrorState, Metric, Skeleton } from '../components/ui.jsx';
import StandingBadge from '../components/StandingBadge.jsx';
import { TrendChart } from '../components/charts.jsx';
import { EmptyNote } from '../components/analytics.jsx';
import { HeroArt } from '../components/Art.jsx';
import { formatDay, formatGwa, formatSemester, formatTerm, plural } from '../format.js';

export default function OverviewPage() {
  const { prefs, profiles, reloadProfiles } = usePrefs();
  const profile = prefs.profile;
  const q = useApi(profile ? () => api.analytics({ profile }) : null, [profile]);
  const d = q.status === 'ready' && q.data.summary.termCount > 0 ? q.data : null;
  const loading = Boolean((profile && q.status === 'loading') || (!profile && profiles.status === 'loading'));

  // Exactly one status line explains why the dashboard has no values.
  let status = null;
  if (profiles.status === 'error' && !profile) status = <ErrorState error={profiles.error} onRetry={reloadProfiles} />;
  else if (q.status === 'error') status = <ErrorState error={q.error} onRetry={q.reload} />;
  else if (!profile && profiles.status === 'ready') {
    status = profiles.list.length
      ? <EmptyNote icon={UserRound} title="No profile selected">Choose a nickname from the Profile selector at the top.</EmptyNote>
      : <EmptyNote icon={Calculator} title="No profiles yet">Calculate your first GWA. Saving it creates your profile.</EmptyNote>;
  } else if (profile && q.status === 'ready' && !d) {
    status = <EmptyNote icon={BookOpen} title={`No semesters for ${profile} yet`}>Save a semester in the GWA Calculator to fill this dashboard.</EmptyNote>;
  }

  const s = d?.summary;
  const latest = d?.terms.at(-1);
  const graded = d ? d.terms.filter((t) => t.gwa !== null) : [];
  const recent = d ? [...d.terms].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 3) : [];
  const none = 'No data yet';
  const latestCard = (
          <Card title="Latest semester" subtitle={latest ? formatTerm(latest.academicYear, latest.semester) : undefined}>
            {loading ? <Skeleton className="h-24" /> : latest ? (
              <>
                <div className="flex items-end justify-between gap-3">
                  <p className="num font-serif text-4xl leading-none text-ink">{formatGwa(latest.gwa)}</p>
                  <StandingBadge standing={latest.standing} />
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-3 text-sm">
                  <div><dt className="text-xs text-ink-3">Subjects</dt><dd className="num font-medium">{latest.subjectCount}</dd></div>
                  <div><dt className="text-xs text-ink-3">Counted units</dt><dd className="num font-medium">{latest.gwaUnits}</dd></div>
                </dl>
                <p className="mt-2 text-[11px] text-ink-3">Standing is indicative.</p>
              </>
            ) : <Placeholder icon={BookOpen} text="Your most recent semester will appear here." />}
          </Card>
  );
  const recentCard = (
          <Card title="Recent records" bodyClassName="px-5 pt-3 pb-4"
            action={d && <Link to="/records" className="text-[13px] font-medium text-brand hover:underline">All records</Link>}>
            {loading ? <Skeleton className="h-24" /> : recent.length ? (
              <ul className="divide-y divide-line">
                {recent.map((r) => (
                  <li key={r.id}>
                    <Link to={`/records/${r.id}`} className="group flex items-center justify-between gap-3 py-2.5">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink">{formatSemester(r.semester)} · {r.academicYear}</span>
                        <span className="text-xs text-ink-3">Saved {formatDay(r.createdAt)}</span>
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="num font-serif text-lg text-ink">{formatGwa(r.gwa)}</span>
                        <ArrowRight aria-hidden="true" className="size-3.5 text-ink-3 transition-transform duration-150 group-hover:translate-x-0.5" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <Placeholder icon={BookOpen} text="Saved semesters will be listed here." />}
          </Card>
  );

  return (
    <div className="space-y-5">
      <section className="glass-strong relative overflow-hidden rounded-3xl">
        <div aria-hidden="true" className="pointer-events-none absolute -top-24 right-10 size-72 rounded-full bg-[var(--glow)] blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 left-1/3 size-72 rounded-full bg-[var(--glow-2)] blur-3xl" />
        <div className="relative grid items-center gap-4 px-6 py-7 sm:px-9 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
          <div>
            {profile && <p className="text-xs font-medium tracking-[0.16em] text-gold-ink uppercase">{profile}</p>}
            <h1 className="mt-2 font-serif text-[2.1rem] leading-[1.1] text-ink sm:text-5xl">Your academic journey.</h1>
            <p className="mt-2 font-serif text-lg text-ink-2 italic">Every grade tells a story.</p>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-2">
              Compute your semestral GWA, keep every semester in one place, and see how your performance changes over time.
            </p>
            <ButtonLink to="/calculator" className="mt-6">
              <Calculator aria-hidden="true" className="size-4" /> {d ? 'Add a semester' : 'Calculate GWA'}
            </ButtonLink>
          </div>
          <HeroArt className="mx-auto hidden w-full max-w-[22rem] md:block" />
        </div>
      </section>

      {status}

      <section aria-label="Academic summary" aria-busy={loading} className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Metric featured loading={loading} icon={Award} label="Latest GWA" value={formatGwa(s?.latestTerm?.gwa)}>
          {s?.latestTerm ? (
            <span className="flex flex-wrap items-center gap-x-2">
              {formatTerm(s.latestTerm.academicYear, s.latestTerm.semester).replace(', AY', ' ·')}
              {s.latestTerm.change != null && <Change value={s.latestTerm.change} />}
            </span>
          ) : none}
        </Metric>
        <Metric loading={loading} icon={Sigma} label="Cumulative GWA" value={formatGwa(s?.cumulativeGwa)}
          info="Σ(grade × units) ÷ Σ counted units over all semesters. Not an average of semester GWAs.">
          {s ? `Across ${plural(s.termCount, 'semester')}` : none}
        </Metric>
        <Metric loading={loading} icon={Layers} label="Counted units" value={s?.countedUnits ?? '—'}
          info="Units included in the GWA. NSTP subjects and INC/DRP are saved but not counted.">
          {s ? `of ${s.totalUnits} units entered` : none}
        </Metric>
        <Metric loading={loading} icon={CalendarRange} label="Semesters" value={s?.termCount ?? '—'}
          info="Each semester counts once. If saved again, the latest save is used.">
          {s ? `${plural(s.subjectEntries, 'subject')} recorded` : none}
        </Metric>
      </section>

      {!loading && d && graded.length < 2 ? (
        <>
          <div className="glass flex items-center gap-3 rounded-2xl px-5 py-3.5 text-[13px] text-ink-2">
            <ChartLine aria-hidden="true" className="size-4 shrink-0 text-ink-3" />
            {graded.length === 1
              ? `One graded semester so far (${formatGwa(graded[0].gwa)}). Your progress chart appears after the second.`
              : 'No semester has a computable GWA yet.'}
          </div>
          <div className="grid items-start gap-5 md:grid-cols-2">
            {latestCard}
            {recentCard}
          </div>
        </>
      ) : (
        <div className="grid gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-2" bodyClassName="p-5 lg:h-[calc(100%-4rem)]" title="Academic progress" subtitle="Semestral GWA · higher on the chart is better"
            action={latest?.change != null && (
              <span className="flex items-center gap-2 rounded-full bg-subtle px-3 py-1 text-xs text-ink-2">
                vs previous <Change value={latest.change} />
              </span>
            )}>
            {loading ? <Skeleton className="h-56" /> : d ? (
              <>
                <TrendChart terms={d.terms} height={330} />
                <p className="mt-1 text-xs text-ink-3">Lower GWA is better (1.00 is the highest grade).</p>
              </>
            ) : <Placeholder icon={ChartLine} text="Your semestral GWA trend will appear here." />}
          </Card>
          <div className="grid gap-5">
            {latestCard}
            {recentCard}
          </div>
        </div>
      )}
    </div>
  );
}

function Placeholder({ icon: Icon, text }) {
  return (
    <div className="flex min-h-24 h-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong px-4 py-6 text-center">
      <Icon aria-hidden="true" className="size-5 text-ink-3" strokeWidth={1.75} />
      <p className="max-w-xs text-[13px] text-ink-2">{text}</p>
    </div>
  );
}
