import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildAnalytics, activeRevisionIds, compareTerms } from '../server/services/analytics.service.js';
import { evaluate } from '../server/services/gwa.service.js';

const scale = new Map(
  ['1.00', '1.25', '1.50', '1.75', '2.00', '2.25', '2.50', '2.75', '3.00'].map((m) => [
    m, { numericValue: Number(m), countsInGwa: true, isDeficiency: false },
  ]),
);
scale.set('5.00', { numericValue: 5, countsInGwa: true, isDeficiency: true });
scale.set('INC', { numericValue: null, countsInGwa: false, isDeficiency: true });
scale.set('DRP', { numericValue: null, countsInGwa: false, isDeficiency: true });
const rules = { deansList: { maxGwa: 1.75, worstGradeAllowed: 2.5, minUnits: 15 }, excludedFromGwaPrefixes: ['NSTP'] };

let nextId = 1;
const rec = (academicYear, semester, subjects, createdAt) => {
  const ev = evaluate(subjects, scale, rules);
  return { id: nextId++, studentAlias: 'Demo', academicYear, semester, subjects, gwa: ev.gwa,
    totalUnits: ev.totalUnits, standing: ev.standing, createdAt };
};
const s = (code, units, grade) => ({ code, units, grade });

test('terms sort chronologically: AY, then 1ST < 2ND < SUMMER', () => {
  const t = [
    { academicYear: '2026-2027', semester: '1ST' },
    { academicYear: '2025-2026', semester: 'SUMMER' },
    { academicYear: '2025-2026', semester: '1ST' },
  ].sort(compareTerms);
  assert.deepEqual(t.map((x) => `${x.academicYear} ${x.semester}`), ['2025-2026 1ST', '2025-2026 SUMMER', '2026-2027 1ST']);
});

test('cumulative GWA is unit-weighted over subjects, not an average of semestral GWAs', () => {
  const a = rec('2025-2026', '1ST', [s('A1', 5, '1.00')], '2025-10-01T00:00:00Z'); // GWA 1.00
  const b = rec('2025-2026', '2ND', [s('B1', 1, '3.00')], '2026-03-01T00:00:00Z'); // GWA 3.00
  const r = buildAnalytics([a, b], scale, rules);
  assert.equal(r.summary.cumulativeGwa, 1.3333); // (5*1 + 1*3) / 6, not (1+3)/2 = 2
  assert.equal(r.summary.countedUnits, 6);
});

test('a re-submitted semester counts once: the latest submission wins', () => {
  const old = rec('2025-2026', '1ST', [s('A1', 3, '3.00')], '2025-10-01T00:00:00Z');
  const fix = rec('2025-2026', '1ST', [s('A1', 3, '1.00')], '2025-10-02T00:00:00Z');
  assert.deepEqual([...activeRevisionIds([old, fix])], [fix.id]);
  const r = buildAnalytics([old, fix], scale, rules);
  assert.equal(r.summary.termCount, 1);
  assert.equal(r.summary.cumulativeGwa, 1);
  assert.equal(r.summary.countedUnits, 3);
  assert.equal(r.summary.supersededCount, 1);
  assert.equal(r.terms[0].submissions, 2);
});

test('change vs previous semester: negative means improvement, with an insight', () => {
  const a = rec('2025-2026', '1ST', [s('A1', 3, '1.75')], '2025-10-01T00:00:00Z');
  const b = rec('2025-2026', '2ND', [s('B1', 3, '1.50')], '2026-03-01T00:00:00Z');
  const r = buildAnalytics([b, a], scale, rules);
  assert.equal(r.terms[0].change, null);
  assert.equal(r.terms[1].change, -0.25);
  assert.equal(r.summary.bestTerm.id, b.id);
  assert.ok(r.insights.some((i) => i.text.startsWith('Your GWA improved by 0.2500')));
});

test('filters narrow terms, but change stays relative to the previous recorded semester', () => {
  const a = rec('2025-2026', '2ND', [s('A1', 3, '2.00')], '2026-03-01T00:00:00Z');
  const b = rec('2026-2027', '1ST', [s('B1', 3, '1.50')], '2026-10-01T00:00:00Z');
  const r = buildAnalytics([a, b], scale, rules, { academicYear: '2026-2027' });
  assert.equal(r.terms.length, 1);
  assert.equal(r.terms[0].change, -0.5);
  assert.equal(r.summary.cumulativeGwa, 1.5);
});

test('distribution counts every entry; INC/DRP are flagged non-numeric; excluded subjects not ranked', () => {
  const a = rec('2025-2026', '1ST', [s('A1', 3, '1.25'), s('A2', 3, 'INC'), s('NSTP 1', 3, '1.00')], '2025-10-01T00:00:00Z');
  const r = buildAnalytics([a], scale, rules);
  const by = Object.fromEntries(r.distribution.map((d) => [d.mark, d]));
  assert.equal(by['1.25'].count, 1);
  assert.equal(by['1.00'].count, 1);
  assert.equal(by.INC.count, 1);
  assert.equal(by.INC.numeric, false);
  assert.ok(r.insights.some((i) => i.text === 'Your strongest recorded subject is A1 (1.25).'));
  assert.ok(r.insights.some((i) => i.text.includes('A2') && i.kind === 'attention'));
});

test('repeated subject code across semesters keeps the latest attempt', () => {
  const a = rec('2025-2026', '1ST', [s('MATH 1', 3, '3.00')], '2025-10-01T00:00:00Z');
  const b = rec('2025-2026', '2ND', [s('MATH 1', 3, '2.00')], '2026-03-01T00:00:00Z');
  const r = buildAnalytics([a, b], scale, rules);
  assert.equal(r.subjects.length, 1);
  assert.equal(r.subjects[0].grade, '2.00');
  assert.equal(r.subjects[0].attempts, 2);
});

test('no records: empty, no division by zero, no insights', () => {
  const r = buildAnalytics([], scale, rules);
  assert.equal(r.summary.cumulativeGwa, null);
  assert.equal(r.summary.countedUnits, 0);
  assert.equal(r.summary.latestTerm, null);
  assert.deepEqual(r.insights, []);
});

test('a single semester produces no trend or change insight', () => {
  const a = rec('2025-2026', '1ST', [s('A1', 3, '1.50')], '2025-10-01T00:00:00Z');
  const r = buildAnalytics([a], scale, rules);
  assert.ok(!r.insights.some((i) => /improved|rose|unchanged|best recorded/.test(i.text)));
});

test('insights name the actual failing and incomplete marks', () => {
  const a = rec('2025-2026', '1ST', [s('IT 412', 3, '5.00'), s('IT 413', 3, 'INC'), s('IT 414', 3, '3.00'), s('IT 415', 3, '1.25')], '2025-10-01T00:00:00Z');
  const t = buildAnalytics([a], scale, rules).insights.map((i) => i.text);
  assert.ok(t.includes('IT 412 (5.00) has a failing grade.'));
  assert.ok(t.includes('IT 413 (INC) is incomplete and not counted in the GWA.'));
  assert.ok(t.includes('IT 414 (3.00) may need extra attention.'));
});

test('a 5.00 counts in the GWA and the distribution', () => {
  const a = rec('2025-2026', '1ST', [s('A1', 3, '1.00'), s('A2', 1, '5.00')], '2025-10-01T00:00:00Z');
  const r = buildAnalytics([a], scale, rules);
  assert.equal(r.summary.cumulativeGwa, 2); // (3*1 + 1*5) / 4
  assert.equal(r.distribution.find((d) => d.mark === '5.00').count, 1);
});
