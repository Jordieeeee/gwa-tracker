// All SQL lives here. Every query is parameterized ($1, $2, ...): no string building.

const toRecordSummary = (r) => ({
  id: r.id,
  studentAlias: r.student_alias,
  academicYear: r.academic_year,
  semester: r.semester,
  totalUnits: r.total_units,
  gwa: r.gwa === null ? null : Number(r.gwa),
  standing: r.standing,
  createdAt: r.created_at,
  ...(r.subject_count !== undefined ? { subjectCount: r.subject_count } : {}),
});

export function createRecordsRepo(pool) {
  let gradeScaleCache = null;

  return {
    async ping() {
      await pool.query('SELECT 1');
    },

    async getGradeScale() {
      const { rows } = await pool.query(
        `SELECT mark, numeric_value, counts_in_gwa, is_deficiency
           FROM grade_scale ORDER BY sort_order`,
      );
      return rows.map((r) => ({
        mark: r.mark,
        numericValue: r.numeric_value === null ? null : Number(r.numeric_value),
        countsInGwa: r.counts_in_gwa,
        isDeficiency: r.is_deficiency,
      }));
    },

    // Cached as a Map for the GWA service; the scale is seeded once and does not change.
    async getGradeScaleMap() {
      if (!gradeScaleCache) {
        const scale = await this.getGradeScale();
        gradeScaleCache = new Map(scale.map((g) => [g.mark, g]));
      }
      return gradeScaleCache;
    },

    // profile (optional): nickname, matched case-insensitively. Not authentication.
    async listRecords(limit = 50, profile = null) {
      const { rows } = await pool.query(
        `SELECT r.id, r.student_alias, r.academic_year, r.semester, r.total_units, r.gwa, r.standing,
                r.created_at,
                (SELECT count(*)::int FROM record_subjects s WHERE s.record_id = r.id) AS subject_count
           FROM records r
          WHERE $2::text IS NULL OR lower(r.student_alias) = lower($2::text)
          ORDER BY r.created_at DESC, r.id DESC LIMIT $1`,
        [limit, profile],
      );
      return rows.map(toRecordSummary);
    },

    // Distinct nicknames (case-insensitive), most recently active first.
    async listProfiles(limit = 100) {
      const { rows } = await pool.query(
        `SELECT (array_agg(student_alias ORDER BY created_at DESC))[1] AS alias,
                count(*)::int AS record_count, max(created_at) AS last_recorded_at
           FROM records GROUP BY lower(student_alias)
          ORDER BY max(created_at) DESC LIMIT $1`,
        [limit],
      );
      return rows.map((r) => ({ alias: r.alias, recordCount: r.record_count, lastRecordedAt: r.last_recorded_at }));
    },

    // Every record of one profile, with its subjects (two queries, no N+1).
    async listProfileRecordsWithSubjects(profile, limit = 200) {
      const { rows } = await pool.query(
        `SELECT id, student_alias, academic_year, semester, total_units, gwa, standing, created_at
           FROM records WHERE lower(student_alias) = lower($1)
          ORDER BY created_at DESC, id DESC LIMIT $2`,
        [profile, limit],
      );
      if (rows.length === 0) return [];
      const ids = rows.map((r) => r.id);
      const subs = await pool.query(
        `SELECT record_id, subject_code, units, grade_mark
           FROM record_subjects WHERE record_id = ANY($1::bigint[]) ORDER BY id`,
        [ids],
      );
      const byRecord = new Map(ids.map((id) => [id, []]));
      for (const s of subs.rows) {
        byRecord.get(s.record_id).push({ code: s.subject_code, units: s.units, grade: s.grade_mark });
      }
      return rows.map((r) => ({ ...toRecordSummary(r), subjects: byRecord.get(r.id) }));
    },

    async getRecordById(id) {
      const { rows } = await pool.query(
        `SELECT id, student_alias, academic_year, semester, total_units, gwa, standing,
                standing_reasons, created_at
           FROM records WHERE id = $1`,
        [id],
      );
      if (rows.length === 0) return null;
      const subjects = await pool.query(
        `SELECT subject_code, units, grade_mark
           FROM record_subjects WHERE record_id = $1 ORDER BY id`,
        [id],
      );
      return {
        ...toRecordSummary(rows[0]),
        reasons: rows[0].standing_reasons,
        subjects: subjects.rows.map((s) => ({ code: s.subject_code, units: s.units, grade: s.grade_mark })),
      };
    },

    // Record + all subjects in ONE transaction: either everything is saved or nothing is.
    async createRecord(input, result) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const { rows } = await client.query(
          `INSERT INTO records
             (student_alias, academic_year, semester, total_units, gwa, standing, standing_reasons)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING id, student_alias, academic_year, semester, total_units, gwa, standing,
                     standing_reasons, created_at`,
          [
            input.studentAlias,
            input.academicYear,
            input.semester,
            result.totalUnits,
            result.gwa,
            result.standing,
            result.reasons,
          ],
        );
        const record = rows[0];
        for (const s of input.subjects) {
          await client.query(
            `INSERT INTO record_subjects (record_id, subject_code, units, grade_mark)
             VALUES ($1, $2, $3, $4)`,
            [record.id, s.code, s.units, s.grade],
          );
        }
        await client.query('COMMIT');
        return {
          ...toRecordSummary(record),
          reasons: record.standing_reasons,
          subjects: input.subjects.map((s) => ({ code: s.code, units: s.units, grade: s.grade })),
        };
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    },
  };
}
