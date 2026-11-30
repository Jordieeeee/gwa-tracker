// Route tests with an in-memory repository: checks status codes and JSON shapes
// without a database. The real-database tests are in api.integration.js.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/app.js';

const SCALE = ['1.00', '1.25', '1.50', '1.75', '2.00', '2.25', '2.50', '2.75', '3.00', '5.00', 'INC', 'DRP'].map((m) => ({
  mark: m,
  numericValue: /\d/.test(m) ? Number(m) : null,
  countsInGwa: /\d/.test(m),
  isDeficiency: ['5.00', 'INC', 'DRP'].includes(m),
}));

function memoryRepo() {
  const records = [];
  let id = 0;
  const summary = ({ subjects, reasons, ...r }) => r;
  return {
    async ping() {},
    async getGradeScale() { return SCALE; },
    async getGradeScaleMap() { return new Map(SCALE.map((g) => [g.mark, g])); },
    async listRecords(limit, profile) {
      return records
        .filter((r) => !profile || r.studentAlias.toLowerCase() === profile.toLowerCase())
        .slice().reverse().slice(0, limit)
        .map((r) => ({ ...summary(r), subjectCount: r.subjects.length }));
    },
    async listProfiles() { return [...new Set(records.map((r) => r.studentAlias))].map((alias) => ({ alias })); },
    async listProfileRecordsWithSubjects(profile, limit = 200) {
      return records.filter((r) => r.studentAlias.toLowerCase() === profile.toLowerCase()).slice().reverse().slice(0, limit).map((r) => ({ ...r }));
    },
    async getRecordById(rid) { return records.find((r) => r.id === rid) ?? null; },
    async createRecord(input, result) {
      const r = { id: ++id, ...input, totalUnits: result.totalUnits, gwa: result.gwa, standing: result.standing,
        reasons: result.reasons, createdAt: new Date(Date.now() + id).toISOString() };
      records.push(r);
      return r;
    },
  };
}

let server, base;
before(async () => {
  server = await new Promise((ok) => { const s = createApp(memoryRepo()).listen(0, () => ok(s)); });
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => server.close());

const post = (body) => fetch(`${base}/records`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const body = (semester, grade) => ({ studentAlias: 'Route Demo', academicYear: '2026-2027', semester,
  subjects: [{ code: 'IT 412', units: 3, grade }, { code: 'NSTP 1', units: 3, grade: '1.00' }] });

test('POST valid -> 201, invalid -> 400', async () => {
  const ok = await post(body('1ST', '1.75'));
  assert.equal(ok.status, 201);
  assert.equal((await ok.json()).data.gwa, 1.75);
  const bad = await post({ ...body('1ST', '1.75'), semester: 'THIRD' });
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).error.code, 'VALIDATION_ERROR');
});

test('GET /records -> 200, supports profile + limit, rejects bad limit', async () => {
  await post(body('2ND', '1.25'));
  const res = await fetch(`${base}/records?profile=route%20demo&limit=1`);
  assert.equal(res.status, 200);
  const { data } = await res.json();
  assert.equal(data.length, 1);
  assert.equal(data[0].subjectCount, 2);
  assert.equal(data[0].gwaUnits, 3); // NSTP excluded
  assert.equal((await fetch(`${base}/records?limit=0`)).status, 400);
  assert.equal((await fetch(`${base}/records?limit=500`)).status, 400);
});

test('GET /records/:id -> 200 with subject breakdown and revision status', async () => {
  const { data } = await (await fetch(`${base}/records/1`)).json();
  assert.equal(data.gwaUnits, 3);
  assert.equal(data.isActiveRevision, true);
  const nstp = data.subjects.find((x) => x.code === 'NSTP 1');
  assert.equal(nstp.counted, false);
  assert.equal(data.subjects.find((x) => x.code === 'IT 412').weighted, 5.25);
});

test('GET /analytics -> 200; re-submission supersedes; profile required', async () => {
  await post(body('1ST', '1.00')); // re-submit 1ST
  const res = await fetch(`${base}/analytics?profile=ROUTE%20DEMO`);
  assert.equal(res.status, 200);
  const { data } = await res.json();
  assert.equal(data.summary.termCount, 2);
  assert.equal(data.summary.supersededCount, 1);
  assert.equal(data.summary.cumulativeGwa, 1.125); // (3*1.00 + 3*1.25) / 6
  const old = await (await fetch(`${base}/records/1`)).json();
  assert.equal(old.data.isActiveRevision, false);

  assert.equal((await fetch(`${base}/analytics`)).status, 400);
  assert.equal((await fetch(`${base}/analytics?profile=x&semester=3RD`)).status, 400);
  assert.equal((await fetch(`${base}/analytics?profile=Demo&academicYear=26-27`)).status, 400);
});

test('GET /analytics for an unknown profile -> 200 with empty data', async () => {
  const { data } = await (await fetch(`${base}/analytics?profile=Nobody`)).json();
  assert.equal(data.summary.termCount, 0);
  assert.equal(data.summary.cumulativeGwa, null);
});

test('GET /profiles and /standing-rules -> 200', async () => {
  assert.equal((await fetch(`${base}/profiles`)).status, 200);
  const rules = await (await fetch(`${base}/standing-rules`)).json();
  assert.equal(rules.data.provisional, true);
  assert.deepEqual(rules.data.excludedFromGwaPrefixes, ['NSTP']);
});
