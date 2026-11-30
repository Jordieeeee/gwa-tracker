// Descriptive academic analytics for ONE profile. Pure functions, unit-tested.
//
// Rules (documented in the README and on the About page):
// - A profile is the set of records with the same nickname (case-insensitive).
//   This is a demonstration strategy, NOT authentication.
// - If a profile submitted the same academic year + semester more than once,
//   only the most recent submission counts (the "active revision"). Earlier ones
//   are kept in Academic Records but marked superseded, so they never inflate
//   cumulative figures.
// - Cumulative GWA is unit-weighted over the subjects of all active revisions,
//   computed by the same evaluate() that computes each semester. It is NOT the
//   average of semestral GWAs.
// - Lower GWA = better (Philippine convention). A negative change is improvement.
import { evaluate } from './gwa.service.js';
import { termKey, compareTerms, activeRevisionIds } from '../../shared/terms.js';

export { termKey, compareTerms, activeRevisionIds };

/** Per-subject breakdown: whether it counts in the GWA and its grade x units. */
export function classifySubject(subject, gradeScale, rules) {
  const info = gradeScale.get(subject.grade);
  const excluded = rules.excludedFromGwaPrefixes.some((p) => subject.code.startsWith(p));
  const numeric = info?.numericValue ?? null;
  const counted = !!info && info.countsInGwa && !excluded;
  return {
    ...subject,
    numericValue: numeric,
    counted,
    excludedByRule: excluded,
    isDeficiency: !!info?.isDeficiency,
    // grade x units, rounded to 2 decimals (grades have 2 decimals, units are integers)
    weighted: counted ? Math.round(numeric * 100 * subject.units) / 100 : null,
  };
}

const round4 = (n) => Math.round(n * 10000) / 10000;

/**
 * @param {Array} records  records of one profile, each with subjects [{code, units, grade}]
 * @param {Map} gradeScale
 * @param {object} rules   STANDING_RULES
 * @param {{academicYear?:string, semester?:string}} filters
 */
export function buildAnalytics(records, gradeScale, rules, filters = {}) {
  const activeIds = activeRevisionIds(records);
  const revisionCount = new Map();
  for (const r of records) revisionCount.set(termKey(r), (revisionCount.get(termKey(r)) ?? 0) + 1);

  // Chronological active terms; change is vs the previous recorded term (before filtering).
  const all = records
    .filter((r) => activeIds.has(r.id))
    .sort(compareTerms)
    .map((r) => {
      const ev = evaluate(r.subjects, gradeScale, rules);
      return {
        id: r.id,
        academicYear: r.academicYear,
        semester: r.semester,
        gwa: r.gwa,
        gwaUnits: ev.gwaUnits,
        totalUnits: r.totalUnits,
        subjectCount: r.subjects.length,
        standing: r.standing,
        createdAt: r.createdAt,
        submissions: revisionCount.get(termKey(r)),
        subjects: r.subjects.map((s) => classifySubject(s, gradeScale, rules)),
      };
    });
  let prev = null;
  for (const t of all) {
    t.change = prev && t.gwa !== null && prev.gwa !== null ? round4(t.gwa - prev.gwa) : null;
    if (t.gwa !== null) prev = t;
  }

  const terms = all.filter(
    (t) =>
      (!filters.academicYear || t.academicYear === filters.academicYear) &&
      (!filters.semester || t.semester === filters.semester),
  );

  const allSubjects = terms.flatMap((t) => t.subjects.map(({ code, units, grade }) => ({ code, units, grade })));
  const cumulative = allSubjects.length ? evaluate(allSubjects, gradeScale, rules) : null;

  const graded = terms.filter((t) => t.gwa !== null);
  const best = graded.reduce((b, t) => (b === null || t.gwa < b.gwa ? t : b), null);
  const latest = graded.at(-1) ?? null;

  // Subject performance: one row per subject code, using the most recent attempt.
  const byCode = new Map();
  for (const t of terms) {
    for (const s of t.subjects) {
      const prior = byCode.get(s.code);
      byCode.set(s.code, {
        code: s.code,
        grade: s.grade,
        numericValue: s.numericValue,
        units: s.units,
        counted: s.counted,
        isDeficiency: s.isDeficiency,
        academicYear: t.academicYear,
        semester: t.semester,
        attempts: (prior?.attempts ?? 0) + 1,
      });
    }
  }
  const subjects = [...byCode.values()].sort(
    (a, b) => (a.numericValue ?? 99) - (b.numericValue ?? 99) || a.code.localeCompare(b.code),
  );

  // Grade distribution over every subject entry of the active revisions.
  const marks = [...gradeScale.keys()];
  const counts = new Map(marks.map((m) => [m, 0]));
  for (const t of terms) for (const s of t.subjects) counts.set(s.grade, (counts.get(s.grade) ?? 0) + 1);
  const distribution = marks.map((mark) => ({
    mark,
    count: counts.get(mark),
    numeric: gradeScale.get(mark).numericValue !== null,
  }));

  const summary = {
    cumulativeGwa: cumulative?.gwa ?? null,
    countedUnits: cumulative?.gwaUnits ?? 0,
    totalUnits: cumulative?.totalUnits ?? 0,
    termCount: terms.length,
    subjectEntries: allSubjects.length,
    bestTerm: best && { id: best.id, academicYear: best.academicYear, semester: best.semester, gwa: best.gwa },
    latestTerm: latest && {
      id: latest.id,
      academicYear: latest.academicYear,
      semester: latest.semester,
      gwa: latest.gwa,
      change: latest.change,
    },
    supersededCount: records.length - activeIds.size,
  };

  return {
    summary,
    terms: terms.map(({ subjects: s, ...t }) => t),
    subjects,
    distribution,
    insights: buildInsights({ terms, subjects, distribution, best, latest }),
  };
}

const SEM_TEXT = { '1ST': '1st Semester', '2ND': '2nd Semester', SUMMER: 'Summer' };
const termText = (t) => `${SEM_TEXT[t.semester]}, AY ${t.academicYear}`;
const fmt2 = (n) => n.toFixed(2);
const listCodes = (arr) => {
  const codes = arr.slice(0, 3).map((s) => s.code);
  const more = arr.length - codes.length;
  return more > 0 ? `${codes.join(', ')} and ${more} more` : codes.join(codes.length === 2 ? ' and ' : ', ');
};

/** Deterministic, rule-based observations. Each one is traceable to a number on the page. */
export function buildInsights({ terms, subjects, distribution, best, latest }) {
  const out = [];
  const graded = terms.filter((t) => t.gwa !== null);

  if (latest && latest.change !== null) {
    const d = Math.abs(latest.change);
    if (d < 0.0001) {
      out.push({ kind: 'neutral', text: `Your GWA in ${termText(latest)} was unchanged from the previous semester.` });
    } else if (latest.change < 0) {
      out.push({ kind: 'positive', text: `Your GWA improved by ${d.toFixed(4)} in ${termText(latest)} compared with the previous semester.` });
    } else {
      out.push({ kind: 'attention', text: `Your GWA rose by ${d.toFixed(4)} in ${termText(latest)} compared with the previous semester (a higher GWA is a lower standing).` });
    }
  }

  if (graded.length >= 3) {
    const last3 = graded.slice(-3);
    if (last3[1].gwa < last3[0].gwa && last3[2].gwa < last3[1].gwa) {
      out.push({ kind: 'positive', text: 'Your GWA has improved for two consecutive semesters.' });
    }
  }

  if (best && graded.length >= 2) {
    out.push({ kind: 'neutral', text: `Your best recorded semester is ${termText(best)}, with a GWA of ${best.gwa.toFixed(4)}.` });
  }

  const numericSubjects = subjects.filter((s) => s.counted);
  if (numericSubjects.length > 0) {
    const top = numericSubjects[0].numericValue;
    const strongest = numericSubjects.filter((s) => s.numericValue === top);
    out.push({
      kind: 'positive',
      text:
        strongest.length === 1
          ? `Your strongest recorded subject is ${strongest[0].code} (${strongest[0].grade}).`
          : `Your strongest recorded subjects are ${listCodes(strongest)} (${fmt2(top)}).`,
    });
  }

  const numericEntries = distribution.filter((d) => d.numeric).reduce((n, d) => n + d.count, 0);
  const high = distribution.filter((d) => d.numeric && Number(d.mark) <= 1.5).reduce((n, d) => n + d.count, 0);
  if (numericEntries > 0 && high > 0) {
    out.push({
      kind: 'neutral',
      text: `${high} of ${numericEntries} numerically graded subject${numericEntries === 1 ? '' : 's'} received 1.50 or better.`,
    });
  }

  const failing = subjects.filter((s) => s.numericValue !== null && s.numericValue >= 5);
  const incomplete = subjects.filter((s) => s.numericValue === null && s.isDeficiency);
  const low = subjects.filter((s) => s.numericValue !== null && s.numericValue >= 2.75 && s.numericValue < 5);
  const named = (arr) => listCodes(arr.map((s) => ({ code: `${s.code} (${s.grade})` })));
  if (failing.length) {
    out.push({ kind: 'attention', text: `${named(failing)} ${failing.length === 1 ? 'has a failing grade' : 'have failing grades'}.` });
  }
  const inc = incomplete.filter((s) => s.grade === 'INC');
  const other = incomplete.filter((s) => s.grade !== 'INC'); // e.g. DRP (dropped)
  if (inc.length) {
    out.push({ kind: 'attention', text: `${named(inc)} ${inc.length === 1 ? 'is' : 'are'} incomplete and not counted in the GWA.` });
  }
  if (other.length) {
    out.push({ kind: 'attention', text: `${named(other)} ${other.length === 1 ? 'was' : 'were'} dropped and not counted in the GWA.` });
  }
  if (low.length) {
    out.push({ kind: 'attention', text: `${named(low)} may need extra attention.` });
  }

  return out;
}
