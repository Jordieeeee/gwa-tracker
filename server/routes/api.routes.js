import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { recordInputSchema, formatIssues } from '../../shared/recordSchema.js';
import { evaluate } from '../services/gwa.service.js';
import { buildAnalytics, classifySubject, activeRevisionIds } from '../services/analytics.service.js';
import { SEMESTERS } from '../../shared/constants.js';
import { STANDING_RULES } from '../config/standing.js';
import { HttpError } from '../middleware/errors.js';

const collapse = (v) => v.trim().replace(/\s+/g, ' ');
function readProfile(value, required) {
  if (value === undefined || value === '') {
    if (required) throw new HttpError(400, 'INVALID_QUERY', 'profile (nickname) is required');
    return null;
  }
  if (typeof value !== 'string' || collapse(value).length < 2 || collapse(value).length > 60) {
    throw new HttpError(400, 'INVALID_QUERY', 'profile must be 2 to 60 characters');
  }
  return collapse(value);
}

export function createApiRouter(repo, { postLimit = 20 } = {}) {
  const router = Router();

  // Spam protection for the only write endpoint (per IP, per 15 minutes).
  const postLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: postLimit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res) =>
      res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Too many submissions. Try again later.' } }),
  });

  // Render health check + keep-alive target. Touches the DB so Supabase sees activity.
  router.get('/health', async (req, res, next) => {
    try {
      await repo.ping();
      res.status(200).json({ status: 'ok', database: 'up' });
    } catch (err) {
      next(err);
    }
  });

  router.get('/grade-scale', async (req, res, next) => {
    try {
      res.status(200).json({ data: await repo.getGradeScale() });
    } catch (err) {
      next(err);
    }
  });

  // Optional query: ?profile=<nickname>&limit=<1-200> (default 50, as before).
  router.get('/records', async (req, res, next) => {
    try {
      const profile = readProfile(req.query.profile, false);
      let limit = 50;
      if (req.query.limit !== undefined) {
        if (!/^\d{1,3}$/.test(String(req.query.limit)) || Number(req.query.limit) < 1 || Number(req.query.limit) > 200) {
          throw new HttpError(400, 'INVALID_QUERY', 'limit must be a whole number from 1 to 200');
        }
        limit = Number(req.query.limit);
      }
      if (!profile) return res.status(200).json({ data: await repo.listRecords(limit, null) });
      // For one profile, also report counted units (same rules as the GWA).
      const [rows, gradeScale] = await Promise.all([
        repo.listProfileRecordsWithSubjects(profile, limit),
        repo.getGradeScaleMap(),
      ]);
      res.status(200).json({
        data: rows.map(({ subjects, ...r }) => ({
          ...r,
          subjectCount: subjects.length,
          gwaUnits: evaluate(subjects, gradeScale, STANDING_RULES).gwaUnits,
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/profiles', async (req, res, next) => {
    try {
      res.status(200).json({ data: await repo.listProfiles(100) });
    } catch (err) {
      next(err);
    }
  });

  // Descriptive analytics for one profile: ?profile=<nickname>[&academicYear=2026-2027][&semester=1ST]
  router.get('/analytics', async (req, res, next) => {
    try {
      const profile = readProfile(req.query.profile, true);
      const { academicYear, semester } = req.query;
      if (academicYear !== undefined && !/^\d{4}-\d{4}$/.test(String(academicYear))) {
        throw new HttpError(400, 'INVALID_QUERY', 'academicYear must look like 2026-2027');
      }
      if (semester !== undefined && !SEMESTERS.includes(String(semester))) {
        throw new HttpError(400, 'INVALID_QUERY', `semester must be one of ${SEMESTERS.join(', ')}`);
      }
      const [records, gradeScale] = await Promise.all([
        repo.listProfileRecordsWithSubjects(profile, 200),
        repo.getGradeScaleMap(),
      ]);
      const analytics = buildAnalytics(records, gradeScale, STANDING_RULES, { academicYear, semester });
      const years = [...new Set(records.map((r) => r.academicYear))].sort();
      res.status(200).json({ data: { profile: records[0]?.studentAlias ?? profile, academicYears: years, ...analytics } });
    } catch (err) {
      next(err);
    }
  });

  // The configured (provisional) rules, so the UI never hardcodes them.
  router.get('/standing-rules', (req, res) => {
    res.status(200).json({ data: { ...STANDING_RULES, provisional: true } });
  });

  router.get('/records/:id', async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!/^[1-9]\d{0,14}$/.test(id)) {
        throw new HttpError(400, 'INVALID_ID', 'Record id must be a positive whole number');
      }
      const record = await repo.getRecordById(Number(id));
      if (!record) throw new HttpError(404, 'NOT_FOUND', `Record ${id} does not exist`);
      // Additive fields: per-subject breakdown and whether a later submission of the
      // same term (same nickname) supersedes this one.
      const gradeScale = await repo.getGradeScaleMap();
      const siblings = await repo.listRecords(200, record.studentAlias);
      const subjects = record.subjects.map((s) => classifySubject(s, gradeScale, STANDING_RULES));
      res.status(200).json({
        data: {
          ...record,
          gwaUnits: subjects.filter((s) => s.counted).reduce((n, s) => n + s.units, 0),
          isActiveRevision: activeRevisionIds(siblings).has(record.id),
          subjects,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/records', postLimiter, async (req, res, next) => {
    try {
      if (!req.is('application/json')) {
        throw new HttpError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send the body as JSON (Content-Type: application/json)');
      }
      const parsed = recordInputSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid input', formatIssues(parsed.error.issues));
      }
      const input = parsed.data;
      const gradeScale = await repo.getGradeScaleMap();
      const result = evaluate(input.subjects, gradeScale, STANDING_RULES);
      const saved = await repo.createRecord(input, result);
      res.status(201).location(`/api/records/${saved.id}`).json({ data: saved });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
