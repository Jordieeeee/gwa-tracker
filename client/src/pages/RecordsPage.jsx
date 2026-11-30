import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Download, FilterX, Search, Lock, BookOpen, UserRound } from 'lucide-react';
import { api } from '../api.js';
import { useApi } from '../lib/useApi.js';
import { usePrefs } from '../lib/prefs.jsx';
import { downloadCsv } from '../lib/csv.js';
import { SEMESTERS, SEMESTER_LABELS, STANDING_LABELS } from '../../../shared/constants.js';
import { activeRevisionIds, compareTerms } from '../../../shared/terms.js';
import { Button, Card, EmptyState, ErrorState, PageHeader, Select, Skeleton, inputClass, cx } from '../components/ui.jsx';
import { EmptyNote } from '../components/analytics.jsx';
import { FolderArt } from '../components/Art.jsx';
import StandingBadge from '../components/StandingBadge.jsx';
import { formatDay, formatGwa, formatSemester } from '../format.js';

const PAGE_SIZE = 10;
const LIMIT = 200;
const ALL = 'all';
const SORTS = {
  recorded: (a, b) => new Date(a.createdAt) - new Date(b.createdAt) || a.id - b.id,
  term: (a, b) => compareTerms(a, b) || a.id - b.id,
  gwa: (a, b) => (a.gwa ?? 99) - (b.gwa ?? 99),
};

export default function RecordsPage() {
  const { prefs, profiles, reloadProfiles } = usePrefs();
  const profile = prefs.profile;
  const [search, setSearch] = useState('');
  const [year, setYear] = useState(ALL);
  const [semester, setSemester] = useState(ALL);
  const [sort, setSort] = useState({ key: 'recorded', dir: 'desc' });
  const [page, setPage] = useState(1);

  const q = useApi(profile ? () => api.listRecords({ profile, limit: LIMIT }) : null, [profile]);
  const records = useMemo(() => q.data ?? [], [q.data]);
  const active = useMemo(() => activeRevisionIds(records), [records]);
  const years = useMemo(() => [...new Set(records.map((r) => r.academicYear))].sort().reverse(), [records]);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    const out = records.filter(
      (r) =>
        (year === ALL || r.academicYear === year) &&
        (semester === ALL || r.semester === semester) &&
        (!term || `${r.academicYear} ${formatSemester(r.semester)} ${STANDING_LABELS[r.standing]} ${r.gwa ?? ''}`.toLowerCase().includes(term)),
    );
    const cmp = SORTS[sort.key];
    return out.sort((a, b) => (sort.dir === 'asc' ? cmp(a, b) : cmp(b, a)));
  }, [records, search, year, semester, sort]);

  useEffect(() => setPage(1), [search, year, semester, sort, profile]);
  useEffect(() => { setYear(ALL); setSemester(ALL); setSearch(''); }, [profile]);
  const filtered = search || year !== ALL || semester !== ALL;
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const shown = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const clear = () => { setSearch(''); setYear(ALL); setSemester(ALL); };
  const toggleSort = (key) => setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'gwa' ? 'asc' : 'desc' }));

  // Exports exactly the filtered, sorted rows shown (all pages).
  const exportCsv = () =>
    downloadCsv(
      `acade-${profile.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${filtered ? 'filtered' : 'all'}-records.csv`,
      ['Academic year', 'Semester', 'GWA', 'Counted units', 'Subjects', 'Standing (indicative)', 'Used in analytics', 'Recorded (UTC)'],
      rows.map((r) => [r.academicYear, SEMESTER_LABELS[r.semester], r.gwa === null ? '' : r.gwa.toFixed(4), r.gwaUnits, r.subjectCount, STANDING_LABELS[r.standing], active.has(r.id) ? 'Yes' : 'No (superseded)', r.createdAt]),
    );

  if (!profile) {
    return (
      <>
        <PageHeader title="Academic Records" />
        {profiles.status === 'error' ? <ErrorState error={profiles.error} onRetry={reloadProfiles} />
          : <EmptyNote icon={UserRound} title="No profile selected">{profiles.list.length ? 'Choose a nickname at the top.' : 'Saved semesters will be listed here.'}</EmptyNote>}
      </>
    );
  }

  return (
    <>
      <PageHeader title="Academic Records" subtitle={q.data ? `${profile} · ${records.length} saved` : profile}
        actions={<Button variant="secondary" onClick={exportCsv} title={filtered ? `Exports the ${rows.length} filtered records` : `Exports all ${rows.length} records`} disabled={!rows.length}><Download aria-hidden="true" className="size-4" /> Export CSV</Button>} />

      {q.status === 'error' ? <ErrorState error={q.error} onRetry={q.reload} /> : q.data && records.length === 0 ? (
        <EmptyNote art={<FolderArt className="w-20 shrink-0" />} title={`No semesters for ${profile} yet`}>Saved semesters will be listed here.</EmptyNote>
      ) : (
        <Card bodyClassName="p-0">
          <div role="group" aria-label="Filter records" className="flex flex-wrap items-center gap-2 border-b border-line p-4">
            <div className="relative min-w-[12rem] flex-1 sm:max-w-xs">
              <label htmlFor="r-search" className="sr-only">Search records</label>
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
              <input id="r-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search" className={inputClass(false, 'h-9 pl-9 text-[13px]')} />
            </div>
            <Select ariaLabel="Academic year" size="sm" className="w-36" value={year} onValueChange={setYear}
              options={[{ value: ALL, label: 'All years' }, ...years.map((y) => ({ value: y, label: y }))]} />
            <Select ariaLabel="Semester" size="sm" className="w-40" value={semester} onValueChange={setSemester}
              options={[{ value: ALL, label: 'All semesters' }, ...SEMESTERS.map((s) => ({ value: s, label: SEMESTER_LABELS[s] }))]} />
            {filtered && <Button variant="ghost" size="sm" onClick={clear}><FilterX aria-hidden="true" className="size-3.5" /> Clear</Button>}
          </div>

          {!q.data && (
            <div role="status" className="space-y-2 p-5"><span className="sr-only">Loading records…</span>{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-9" />)}</div>
          )}
          {q.data && rows.length === 0 && (
            <EmptyState compact icon={Search} title="No records match" action={<Button variant="secondary" size="sm" onClick={clear}>Clear filters</Button>} />
          )}

          {shown.length > 0 && (
            <>
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Academic records. Sortable columns have buttons in their headers.</caption>
                  <thead className="border-b border-line bg-subtle/60 text-xs text-ink-2">
                    <tr>
                      <SortTh label="Academic year" k="term" sort={sort} onSort={toggleSort} first />
                      <th scope="col" className="px-3 py-2.5 font-medium">Semester</th>
                      <SortTh label="GWA" k="gwa" sort={sort} onSort={toggleSort} right />
                      <th scope="col" className="px-3 py-2.5 text-right font-medium">Counted units</th>
                      <th scope="col" className="px-3 py-2.5 font-medium">Standing</th>
                      <SortTh label="Recorded" k="recorded" sort={sort} onSort={toggleSort} />
                      <th scope="col" className="px-5 py-2.5"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {shown.map((r) => (
                      <tr key={r.id} className={cx('hover:bg-subtle/50', !active.has(r.id) && 'text-ink-3')}>
                        <td className="num px-5 py-3 font-medium">{r.academicYear}</td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          {formatSemester(r.semester)}
                          {!active.has(r.id) && <span className="ml-1.5 text-xs" title="Saved again later; the later save is used">· superseded</span>}
                        </td>
                        <td className="num px-3 py-3 text-right font-semibold">{formatGwa(r.gwa)}</td>
                        <td className="num px-3 py-3 text-right">{r.gwaUnits}</td>
                        <td className="px-3 py-3"><StandingBadge standing={r.standing} /></td>
                        <td className="px-3 py-3 whitespace-nowrap text-ink-2">{formatDay(r.createdAt)}</td>
                        <td className="px-5 py-3 text-right">
                          <Link to={`/records/${r.id}`} className="text-[13px] font-medium text-brand hover:underline">
                            View<span className="sr-only"> {formatSemester(r.semester)} {r.academicYear}</span>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul className="divide-y divide-line lg:hidden">
                {shown.map((r) => (
                  <li key={r.id}>
                    <Link to={`/records/${r.id}`} className="flex items-center justify-between gap-4 px-4 py-3.5 hover:bg-subtle/50">
                      <div className="min-w-0">
                        <p className="font-medium">{formatSemester(r.semester)} · {r.academicYear}</p>
                        <p className="mt-0.5 text-xs text-ink-2">{formatDay(r.createdAt)}{!active.has(r.id) && ' · superseded'}</p>
                        <StandingBadge standing={r.standing} className="mt-1.5" />
                      </div>
                      <div className="text-right">
                        <p className="num font-serif text-xl">{formatGwa(r.gwa)}</p>
                        <p className="num text-xs text-ink-2">{r.gwaUnits} units</p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>

              {pages > 1 && (
                <nav aria-label="Pagination" className="flex items-center justify-between gap-3 border-t border-line px-5 py-3 text-[13px] text-ink-2">
                  <span className="num">Page {page} of {pages}</span>
                  <div className="flex gap-1">
                    <Button variant="secondary" size="sm" onClick={() => setPage((p) => p - 1)} disabled={page === 1} aria-label="Previous page"><ChevronLeft aria-hidden="true" className="size-4" /></Button>
                    <Button variant="secondary" size="sm" onClick={() => setPage((p) => p + 1)} disabled={page === pages} aria-label="Next page"><ChevronRight aria-hidden="true" className="size-4" /></Button>
                  </div>
                </nav>
              )}
            </>
          )}
        </Card>
      )}

      <p className="mt-4 flex items-center gap-2 text-xs text-ink-3">
        <Lock aria-hidden="true" className="size-3.5 shrink-0" /> Records are public and read-only.
      </p>
    </>
  );
}

function SortTh({ label, k, sort, onSort, right, first }) {
  const on = sort.key === k;
  const Icon = sort.dir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th scope="col" aria-sort={on ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'} className={cx('py-1.5 font-medium', first ? 'px-4' : 'px-2', right && 'text-right')}>
      <button type="button" onClick={() => onSort(k)} className={cx('inline-flex items-center gap-1 rounded px-1 py-1 whitespace-nowrap hover:text-ink', on && 'text-ink', right && 'flex-row-reverse')}>
        {label}
        <Icon aria-hidden="true" className={cx('size-3', !on && 'opacity-0')} />
      </button>
    </th>
  );
}
