import { SEMESTER_LABELS } from '../../shared/constants.js';

// GWA is stored to 4 decimals; it is shown to 4 everywhere for consistency.
export const formatGwa = (gwa) => (gwa === null || gwa === undefined ? '—' : gwa.toFixed(4));

export const formatSemester = (s) => SEMESTER_LABELS[s] ?? s;
export const formatTerm = (academicYear, semester) => `${formatSemester(semester)}, AY ${academicYear}`;
export const shortTerm = (academicYear, semester) =>
  `${{ '1ST': '1st', '2ND': '2nd', SUMMER: 'Sum' }[semester] ?? semester} ${academicYear.slice(2, 4)}–${academicYear.slice(7, 9)}`;

export const formatDate = (iso) =>
  new Date(iso).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Manila' });
export const formatDay = (iso) =>
  new Date(iso).toLocaleDateString('en-PH', { dateStyle: 'medium', timeZone: 'Asia/Manila' });

// AY starts in August: Nov 2026 -> "2026-2027", Mar 2027 -> "2026-2027".
export function currentAcademicYear(now = new Date()) {
  const y = now.getFullYear();
  return now.getMonth() >= 7 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}

export const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;
