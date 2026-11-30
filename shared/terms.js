// Term ordering and the "active revision" rule, shared by server analytics and
// the Records page so both always agree.
import { SEMESTERS } from './constants.js';

const SEM_ORDER = Object.fromEntries(SEMESTERS.map((s, i) => [s, i]));

export const termKey = (r) => `${r.academicYear}|${r.semester}`;

// Chronological: academic year, then 1ST < 2ND < SUMMER.
export function compareTerms(a, b) {
  const ya = Number(a.academicYear.slice(0, 4));
  const yb = Number(b.academicYear.slice(0, 4));
  return ya - yb || SEM_ORDER[a.semester] - SEM_ORDER[b.semester];
}

const newer = (a, b) => {
  const t = new Date(a.createdAt) - new Date(b.createdAt);
  return t !== 0 ? t > 0 : a.id > b.id;
};

const profileKey = (r) => (r.studentAlias ?? '').toLowerCase();

/**
 * Ids of records that are the active revision of their term: for each profile
 * (nickname, case-insensitive) and AY + semester, the most recent submission.
 */
export function activeRevisionIds(records) {
  const latest = new Map();
  for (const r of records) {
    const k = `${profileKey(r)}|${termKey(r)}`;
    if (!latest.has(k) || newer(r, latest.get(k))) latest.set(k, r);
  }
  return new Set([...latest.values()].map((r) => r.id));
}
