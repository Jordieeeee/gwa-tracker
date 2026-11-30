import { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Trash2, Eraser, CloudUpload, ArrowRight, RotateCcw, Loader2, AlertCircle, CheckCircle2, BookText } from 'lucide-react';
import { api, ApiError } from '../api.js';
import { recordInputSchema, formatIssues, normalizeCode } from '../../../shared/recordSchema.js';
import { GRADE_MARKS, SEMESTERS, SEMESTER_LABELS, LIMITS } from '../../../shared/constants.js';
import { currentAcademicYear, formatGwa, formatTerm } from '../format.js';
import { usePrefs } from '../lib/prefs.jsx';
import { useToast } from '../lib/toast.jsx';
import { useApi, useSlow } from '../lib/useApi.js';
import { Button, ButtonLink, Card, ColdStartNote, ConfirmDialog, Field, FieldError, InfoTip, PageHeader, Select, inputClass } from '../components/ui.jsx';
import StandingBadge from '../components/StandingBadge.jsx';
import SubjectTable from '../components/SubjectTable.jsx';
import { SuccessArt } from '../components/Art.jsx';
import GradingRulesDialog from '../components/GradingRulesDialog.jsx';
import YearSelect from '../components/YearSelect.jsx';

const blankRow = (id) => ({ id, code: '', units: '3', grade: '' });
const GRID = 'sm:grid-cols-[2rem_minmax(8rem,1fr)_5.5rem_8rem_2.5rem]';

export default function CalculatorPage() {
  const { prefs, update, reloadProfiles } = usePrefs();
  const [params] = useSearchParams();
  const toast = useToast();
  const nextId = useRef(2);
  const summaryRef = useRef(null);
  const formRef = useRef(null);

  const [alias, setAlias] = useState(params.get('new') ? '' : prefs.profile);
  const [academicYear, setAcademicYear] = useState(prefs.defaultYear || currentAcademicYear());
  const [semester, setSemester] = useState(prefs.defaultSemester || '1ST');
  const [rows, setRows] = useState([blankRow(1)]);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [result, setResult] = useState(null);
  const slow = useSlow(submitting);

  const scaleQ = useApi(() => api.gradeScale(), []);
  const rulesQ = useApi(() => api.standingRules(), []);
  const scale = scaleQ.data;
  const gradeOptions = (scale ? scale.map((g) => g.mark) : GRADE_MARKS).map((g) => ({ value: g, label: g }));

  // Browser-side preview only. The saved GWA is always computed by the server.
  const preview = useMemo(() => {
    const excluded = rulesQ.data?.excludedFromGwaPrefixes;
    const byMark = scale && new Map(scale.map((g) => [g.mark, g]));
    let counted = 0;
    let hundredths = 0;
    for (const r of rows) {
      const u = Number(r.units);
      const g = byMark?.get(r.grade);
      if (!Number.isInteger(u) || u < LIMITS.unitsMin || u > LIMITS.unitsMax) continue;
      if (!g || !g.countsInGwa || !excluded || excluded.some((p) => normalizeCode(r.code).startsWith(p))) continue;
      counted += u;
      hundredths += Math.round(g.numericValue * 100) * u;
    }
    return { ready: !!(byMark && excluded), counted, gwa: counted ? Math.round((hundredths * 100) / counted) / 10000 : null };
  }, [rows, scale, rulesQ.data]);

  const dirty = rows.some((r) => r.code.trim() || r.grade) || rows.length > 1;

  const clearError = (key) => errors[key] && setErrors(({ [key]: _, ...rest }) => rest);
  const updateRow = (id, field, value) => {
    const i = rows.findIndex((r) => r.id === id);
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
    clearError(`subjects[${i}].${field}`);
  };
  const addRow = () => {
    if (rows.length >= LIMITS.subjectsMax) return;
    const id = nextId.current++;
    setRows((rs) => [...rs, blankRow(id)]);
    setErrors({});
    requestAnimationFrame(() => document.getElementById(`code-${id}`)?.focus());
  };
  const removeRow = (id) => {
    const i = rows.findIndex((r) => r.id === id);
    const target = rows[i + 1] ?? rows[i - 1];
    setRows((rs) => rs.filter((r) => r.id !== id));
    setErrors({}); // indexes shift; stale messages would point at the wrong row
    requestAnimationFrame(() => document.getElementById(`code-${target?.id}`)?.focus());
  };
  const clearForm = () => {
    setRows([blankRow(nextId.current++)]);
    setErrors({});
    setSubmitError(null);
    setConfirmClear(false);
  };

  // Enter in a subject field jumps to the next row (adding one) instead of submitting.
  const onRowKeyDown = (e, index) => {
    if (e.key !== 'Enter' || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const next = rows[index + 1];
    if (next) document.getElementById(`code-${next.id}`)?.focus();
    else addRow();
  };

  const showErrors = (details) => {
    const map = {};
    for (const d of details) {
      if (!map[d.field]) map[d.field] = d.field.endsWith('.grade') ? 'Select a grade' : d.message;
    }
    setErrors(map);
    requestAnimationFrame(() => summaryRef.current?.focus());
  };

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitError(null);
    const body = {
      studentAlias: alias,
      academicYear,
      semester,
      subjects: rows.map((r) => ({ code: r.code, units: r.units === '' ? NaN : Number(r.units), grade: r.grade })),
    };
    const check = recordInputSchema.safeParse(body);
    if (!check.success) return showErrors(formatIssues(check.error.issues));
    setErrors({});
    setSubmitting(true);
    try {
      const record = await api.createRecord(body); // throws unless the server answered 201
      const detail = await api.getRecord(record.id).catch(() => null);
      setResult({ record, detail });
      toast('Saved.', 'success');
      update({ profile: record.studentAlias });
      reloadProfiles();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (err instanceof ApiError && err.status === 400 && err.details?.length) showErrors(err.details);
      else {
        setSubmitError(err);
        toast('Not saved. Your entries are kept.', 'error');
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (result) return <Result result={result} onAnother={() => { setResult(null); clearForm(); }} />;

  const errorCount = Object.keys(errors).length;

  return (
    <>
      <PageHeader title="GWA Calculator" />

      <form ref={formRef} onSubmit={handleSubmit} noValidate
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); formRef.current?.requestSubmit(); } }}
        className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="min-w-0 space-y-6">
          <div ref={summaryRef} tabIndex={-1} aria-live="assertive" className="focus:outline-none empty:hidden">
            {errorCount > 0 && (
              <div role="alert" className="flex items-center gap-2 rounded-xl border border-error/30 bg-error-soft px-4 py-2.5 text-sm text-ink">
                <AlertCircle aria-hidden="true" className="size-4 shrink-0 text-error" />
                Fix {errorCount === 1 ? '1 field' : `${errorCount} fields`} to continue.
              </div>
            )}
          </div>

          <Card>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Nickname" htmlFor="alias" error={errors.studentAlias} errorId="alias-error" hintId="alias-hint" hint="Public. Never use your real name or ID.">
                <input id="alias" value={alias} onChange={(e) => { setAlias(e.target.value); clearError('studentAlias'); }} maxLength={LIMITS.aliasMax} autoComplete="off" placeholder="e.g. Maple"
                  aria-invalid={!!errors.studentAlias} aria-describedby={errors.studentAlias ? 'alias-error' : 'alias-hint'} className={inputClass(errors.studentAlias)} />
              </Field>
              <Field label="Academic year" htmlFor="ay" error={errors.academicYear} errorId="ay-error">
                <YearSelect id="ay" value={academicYear} onValueChange={(v) => { setAcademicYear(v); clearError('academicYear'); }}
                  hasError={!!errors.academicYear} describedBy="ay-error" />
              </Field>
              <Field label="Semester" htmlFor="sem" error={errors.semester}>
                <Select id="sem" value={semester} onValueChange={setSemester} hasError={!!errors.semester}
                  options={SEMESTERS.map((s) => ({ value: s, label: SEMESTER_LABELS[s] }))} />
              </Field>
            </div>
          </Card>

          <Card title="Subjects" bodyClassName="p-0 pt-3"
            action={
              <div className="flex gap-1">
                <Button variant="ghost" size="sm" onClick={() => setRulesOpen(true)}>
                  <BookText aria-hidden="true" className="size-3.5" /> Grading rules
                </Button>
                <Button variant="ghost" size="sm" onClick={() => (dirty ? setConfirmClear(true) : clearForm())} disabled={!dirty}>
                  <Eraser aria-hidden="true" className="size-3.5" /> Clear
                </Button>
              </div>
            }>
            {errors.subjects && <div className="px-5 pb-2"><FieldError id="subjects-error" message={errors.subjects} /></div>}
            <div role="table" aria-label="Subjects" className="text-sm">
              <div role="row" className={`hidden ${GRID} gap-3 border-y border-line bg-subtle/60 px-5 py-2 text-xs font-medium text-ink-2 sm:grid`}>
                <span role="columnheader">#</span>
                <span role="columnheader">Subject code</span>
                <span role="columnheader">Units</span>
                <span role="columnheader">Grade</span>
                <span role="columnheader"><span className="sr-only">Remove</span></span>
              </div>
              <ol className="divide-y divide-line border-b border-line">
                {rows.map((row, i) => {
                  const n = i + 1;
                  const e = { code: errors[`subjects[${i}].code`], units: errors[`subjects[${i}].units`], grade: errors[`subjects[${i}].grade`] };
                  return (
                    <li key={row.id} role="row" className={`grid grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,1fr)_2.5rem] items-start gap-x-3 gap-y-2 px-5 py-3 ${GRID}`}>
                      <span role="cell" className="num pt-2.5 text-xs text-ink-3">{n}</span>
                      <div role="cell" className="col-span-2 sm:col-span-1">
                        <label htmlFor={`code-${row.id}`} className="mb-1 block text-xs text-ink-2 sm:sr-only">Subject {n} code</label>
                        <input id={`code-${row.id}`} value={row.code} onChange={(ev) => updateRow(row.id, 'code', ev.target.value)} onKeyDown={(ev) => onRowKeyDown(ev, i)}
                          placeholder="IT 412" maxLength={LIMITS.codeMax} autoComplete="off" spellCheck={false}
                          aria-invalid={!!e.code} aria-describedby={`code-${row.id}-error`} className={inputClass(e.code, 'uppercase placeholder:normal-case')} />
                        <FieldError id={`code-${row.id}-error`} message={e.code} />
                      </div>
                      <div role="cell" className="col-start-2 sm:col-start-auto">
                        <label htmlFor={`units-${row.id}`} className="mb-1 block text-xs text-ink-2 sm:sr-only">Subject {n} units</label>
                        <input id={`units-${row.id}`} type="number" min={LIMITS.unitsMin} max={LIMITS.unitsMax} step="1" value={row.units}
                          onChange={(ev) => updateRow(row.id, 'units', ev.target.value)} onKeyDown={(ev) => onRowKeyDown(ev, i)}
                          aria-invalid={!!e.units} aria-describedby={`units-${row.id}-error`} className={inputClass(e.units, 'num')} />
                        <FieldError id={`units-${row.id}-error`} message={e.units} />
                      </div>
                      <div role="cell">
                        <label id={`grade-${row.id}-label`} htmlFor={`grade-${row.id}`} className="mb-1 block text-xs text-ink-2 sm:sr-only">Subject {n} grade</label>
                        <Select id={`grade-${row.id}`} value={row.grade} onValueChange={(v) => updateRow(row.id, 'grade', v)} placeholder="Grade"
                          hasError={!!e.grade} describedBy={`grade-${row.id}-error`} options={gradeOptions} className="num" />
                        <FieldError id={`grade-${row.id}-error`} message={e.grade} />
                      </div>
                      <div role="cell" className="col-start-4 row-start-1 flex justify-end sm:col-start-auto sm:row-start-auto">
                        <button type="button" onClick={() => removeRow(row.id)} disabled={rows.length === 1} aria-label={`Remove subject ${n}`}
                          className="grid size-10 place-items-center rounded-lg text-ink-3 transition-colors duration-150 hover:bg-error-soft hover:text-error disabled:pointer-events-none disabled:opacity-30">
                          <Trash2 aria-hidden="true" className="size-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
              <Button variant="secondary" size="sm" onClick={addRow} disabled={rows.length >= LIMITS.subjectsMax}>
                <Plus aria-hidden="true" className="size-4" /> Add subject
              </Button>

            </div>
          </Card>
        </div>

        <aside aria-label="Summary" className="xl:sticky xl:top-20">
          <Card glass>
            <p className="flex items-center gap-1.5 text-[13px] font-medium text-ink-2">
              Estimated GWA
              <InfoTip label="About the estimate" text="Live preview: Σ(grade × units) ÷ Σ counted units. The saved result is computed by the server." />
            </p>
            <p className="num mt-1 font-serif text-5xl leading-none text-ink">{preview.ready ? formatGwa(preview.gwa) : '—'}</p>
            <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4 text-sm">
              <div><dt className="text-xs text-ink-2">Subjects</dt><dd className="num mt-0.5 font-medium">{rows.length}</dd></div>
              <div><dt className="text-xs text-ink-2">Counted units</dt><dd className="num mt-0.5 font-medium">{preview.ready ? preview.counted : '—'}</dd></div>
            </dl>

            {submitError && (
              <div role="alert" className="mt-4 rounded-lg border border-error/30 bg-error-soft px-3 py-2 text-[13px] text-ink">
                <p className="font-medium">Not saved</p>
                <p className="text-ink-2">{submitError.message}</p>
              </div>
            )}
            <Button type="submit" className="mt-5 w-full" disabled={submitting}>
              {submitting ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <CloudUpload aria-hidden="true" className="size-4" />}
              {submitting ? 'Saving…' : 'Compute and save'}
            </Button>
            {errorCount > 0 && (
              <p role="alert" className="mt-2 flex items-center gap-1.5 text-xs text-error">
                <AlertCircle aria-hidden="true" className="size-3.5 shrink-0" />
                Not saved: fix {errorCount === 1 ? '1 field' : `${errorCount} fields`} first.
              </p>
            )}
            {slow && <div className="mt-2"><ColdStartNote /></div>}
          </Card>
        </aside>
      </form>

      <GradingRulesDialog open={rulesOpen} onOpenChange={setRulesOpen} />
      <ConfirmDialog open={confirmClear} title="Clear all subjects?" confirmLabel="Clear" onConfirm={clearForm} onCancel={() => setConfirmClear(false)}>
        Unsaved subjects will be removed.
      </ConfirmDialog>
    </>
  );
}

function Result({ result, onAnother }) {
  const { record, detail } = result;
  return (
    <section aria-labelledby="result-heading" className="mx-auto max-w-3xl space-y-6">
      <div className="glass relative overflow-hidden rounded-2xl p-6 shadow-pop sm:p-8">
        <SuccessArt className="pointer-events-none absolute top-4 right-4 w-24 sm:w-32" />
        <p role="status" className="flex items-center gap-1.5 text-[13px] font-medium text-success">
          <CheckCircle2 aria-hidden="true" className="size-4" /> Saved as record #{record.id}
        </p>
        <h1 id="result-heading" className="mt-3 text-sm text-ink-2">{record.studentAlias} · {formatTerm(record.academicYear, record.semester)}</h1>
        <p className="num mt-3 font-serif text-6xl leading-none text-ink">{formatGwa(record.gwa)}</p>
        <p className="mt-2 text-[13px] text-ink-2">Semestral GWA</p>
        <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3 border-t border-line pt-5 text-sm">
          <div><dt className="text-xs text-ink-2">Standing (indicative)</dt><dd className="mt-1"><StandingBadge standing={record.standing} /></dd></div>
          <div><dt className="text-xs text-ink-2">Counted units</dt><dd className="num mt-1 font-medium">{detail ? detail.gwaUnits : '—'}</dd></div>
          <div><dt className="text-xs text-ink-2">Subjects</dt><dd className="num mt-1 font-medium">{record.subjects.length}</dd></div>
        </dl>
        <div className="mt-6 flex flex-wrap gap-2">
          <ButtonLink to={`/records/${record.id}`}>View record <ArrowRight aria-hidden="true" className="size-4" /></ButtonLink>
          <Button variant="secondary" onClick={onAnother}><RotateCcw aria-hidden="true" className="size-4" /> Calculate another</Button>
        </div>
      </div>
      {detail && (
        <Card title="Breakdown" bodyClassName="p-0 pt-3">
          <SubjectTable subjects={detail.subjects} />
        </Card>
      )}
    </section>
  );
}
