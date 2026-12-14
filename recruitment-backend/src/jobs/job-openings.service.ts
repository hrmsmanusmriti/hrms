import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import {
  ALLOWED_EMPLOYMENT_TYPES,
  ALLOWED_JOB_STATUSES,
  ALLOWED_WORK_MODES,
  ExperienceLevel,
  JobOpeningStatus,
  parseStrictIsoDate,
  resolveApplicationFormConfig,
} from '../common/recruitment.constants';

@Injectable()
export class JobOpeningsService {
  constructor(private readonly db: DatabaseService) {}

  private normalizeSkills(raw?: string[]): string[] {
    if (!Array.isArray(raw)) return [];
    const seen = new Set<string>();
    const result: string[] = [];
    for (const item of raw) {
      const cleaned = String(item).trim();
      const key = cleaned.toLowerCase();
      if (cleaned.length > 0 && !seen.has(key)) {
        seen.add(key);
        result.push(cleaned);
      }
    }
    return result;
  }

  async createJobOpening(
    actor: {
      employeeId: number;
      email: string;
      roleCode: string;
      departmentId: number;
      actorType: string;
    },
    payload: {
      requisitionId: number;
      title?: string;
      description: string;
      requiredSkills?: string[];
      preferredSkills?: string[];
      eligibilityCriteria?: string;
      maxNoticePeriodDays?: number;
      vacancies?: number;
      minExperienceYears?: number;
      maxExperienceYears?: number | null;
      minCtc?: number;
      maxCtc?: number;
      expiresAt: string; // YYYY-MM-DD
      applicationFormConfig?: Record<string, unknown>;
    },
  ) {
    const requisitionId = Number(payload.requisitionId);
    if (!Number.isInteger(requisitionId) || requisitionId <= 0) {
      throw new BadRequestException('requisitionId must be a positive integer');
    }

    if (!payload.description || payload.description.trim().length < 20) {
      throw new BadRequestException(
        'description must be at least 20 characters long',
      );
    }

    const expiresAt = parseStrictIsoDate(payload?.expiresAt, 'expiresAt');

    const requiredSkills = this.normalizeSkills(payload.requiredSkills);
    const requiredKeys = new Set(requiredSkills.map((s) => s.toLowerCase()));
    const preferredSkills = this.normalizeSkills(
      payload.preferredSkills,
    ).filter((s) => !requiredKeys.has(s.toLowerCase()));

    const eligibilityCriteria = payload.eligibilityCriteria?.trim() || null;

    return this.db.withTransaction(async (client) => {
      // 1. Lock the requisition row and verify it is APPROVED
      const reqRes = await client.query(
        `SELECT mr.*, des.code AS designation_code, des.title AS designation_title
         FROM manpower_requisitions mr
         JOIN designations des ON des.id = mr.designation_id
         WHERE mr.id = $1
         FOR UPDATE OF mr`,
        [requisitionId],
      );

      const reqRow = reqRes.rows[0];
      if (!reqRow) {
        throw new NotFoundException(`Requisition #${requisitionId} not found`);
      }

      if (reqRow.status !== 'APPROVED') {
        throw new ConflictException(
          `Cannot create job opening from requisition ${reqRow.requisition_code} with status ${reqRow.status}`,
        );
      }

      // 2. Verify remaining available headcount on this requisition
      const allocatedRes = await client.query(
        `SELECT COALESCE(SUM(vacancies), 0)::int AS allocated
         FROM job_openings
         WHERE requisition_id = $1
           AND status <> 'ARCHIVED'`,
        [requisitionId],
      );

      const alreadyAllocated = Number(allocatedRes.rows[0].allocated);
      const remainingHeadcount =
        Number(reqRow.headcount_requested) - alreadyAllocated;

      if (remainingHeadcount <= 0) {
        throw new ConflictException(
          `All ${reqRow.headcount_requested} vacancies for requisition ${reqRow.requisition_code} have already been allocated`,
        );
      }

      const vacancies =
        payload.vacancies !== undefined
          ? Number(payload.vacancies)
          : remainingHeadcount;

      if (!Number.isInteger(vacancies) || vacancies <= 0) {
        throw new BadRequestException('vacancies must be a positive integer');
      }

      if (vacancies > remainingHeadcount) {
        throw new BadRequestException(
          `Requested vacancies (${vacancies}) exceed remaining approved headcount (${remainingHeadcount}) for ${reqRow.requisition_code}`,
        );
      }

      // 3. Resolve experience (preserving nullable max_experience_years) & CTC bounds
      const minExp =
        payload.minExperienceYears !== undefined
          ? Number(payload.minExperienceYears)
          : Number(reqRow.min_experience_years ?? 0);

      const maxExp =
        payload.maxExperienceYears !== undefined
          ? payload.maxExperienceYears === null
            ? null
            : Number(payload.maxExperienceYears)
          : reqRow.max_experience_years !== null
            ? Number(reqRow.max_experience_years)
            : null;

      const minCtc =
        payload.minCtc !== undefined
          ? Number(payload.minCtc)
          : Number(reqRow.budget_min_ctc);
      const maxCtc =
        payload.maxCtc !== undefined
          ? Number(payload.maxCtc)
          : Number(reqRow.budget_max_ctc);

      const defaultNoticeDays = minExp === 0 ? 0 : 30;
      const maxNoticePeriodDays =
        payload.maxNoticePeriodDays !== undefined
          ? Number(payload.maxNoticePeriodDays)
          : defaultNoticeDays;

      if (Number.isNaN(minExp) || minExp < 0) {
        throw new BadRequestException('minExperienceYears must be >= 0');
      }
      if (maxExp !== null && (Number.isNaN(maxExp) || maxExp < minExp)) {
        throw new BadRequestException(
          'maxExperienceYears must be greater than or equal to minExperienceYears',
        );
      }
      if (
        Number.isNaN(minCtc) ||
        Number.isNaN(maxCtc) ||
        minCtc < 0 ||
        maxCtc < minCtc
      ) {
        throw new BadRequestException(
          'maxCtc must be greater than or equal to minCtc (and >= 0)',
        );
      }
      if (maxCtc > Number(reqRow.budget_max_ctc)) {
        throw new BadRequestException(
          `maxCtc (${maxCtc}) cannot exceed requisition approved budget (${reqRow.budget_max_ctc})`,
        );
      }
      if (!Number.isInteger(maxNoticePeriodDays) || maxNoticePeriodDays < 0) {
        throw new BadRequestException(
          'maxNoticePeriodDays must be a non-negative integer',
        );
      }

      // 4. Auto-populate application_form_config from requisition experience_level + optional HR overrides
      const resolvedFormConfig = resolveApplicationFormConfig(
        (reqRow.experience_level ?? 'ENTRY') as ExperienceLevel,
        payload.applicationFormConfig,
      );

      // 5. Generate job_code (JOB-YYYY-<DESIG_CODE>-NNN)
      const seqRes = await client.query(
        `SELECT nextval('job_openings_id_seq') AS next_id`,
      );
      const nextId = Number(seqRes.rows[0].next_id);
      const year = new Date().getUTCFullYear();
      const desigCode = String(reqRow.designation_code).trim().toUpperCase();
      const jobCode = `JOB-${year}-${desigCode}-${String(nextId).padStart(3, '0')}`;
      const title = payload.title?.trim() || reqRow.designation_title;

      const insertRes = await client.query(
        `INSERT INTO job_openings (
           id,
           job_code,
           requisition_id,
           department_id,
           designation_id,
           work_location_id,
           title,
           description,
           required_skills,
           preferred_skills,
           eligibility_criteria,
           employment_type,
           work_mode,
           max_notice_period_days,
           min_experience_years,
           max_experience_years,
           min_ctc,
           max_ctc,
           vacancies,
           filled_count,
           expires_at,
           status,
           application_form_config,
           created_by_employee_id
         )
         VALUES (
           $1, $2, $3, $4, $5, $6, $7, $8,
           $9::jsonb, $10::jsonb, $11, $12, $13, $14,
           $15, $16, $17, $18, $19, 0, $20, 'DRAFT', $21::jsonb, $22
         )
         RETURNING *`,
        [
          nextId,
          jobCode,
          requisitionId,
          reqRow.department_id,
          reqRow.designation_id,
          reqRow.work_location_id,
          title,
          payload.description.trim(),
          JSON.stringify(requiredSkills),
          JSON.stringify(preferredSkills),
          eligibilityCriteria,
          reqRow.employment_type,
          reqRow.work_mode,
          maxNoticePeriodDays,
          minExp,
          maxExp,
          minCtc,
          maxCtc,
          vacancies,
          expiresAt,
          JSON.stringify(resolvedFormConfig),
          actor.employeeId,
        ],
      );

      return insertRes.rows[0];
    });
  }

  async updateJobFormConfig(
    jobId: number,
    overrides: Record<string, unknown>,
  ) {
    if (!Number.isInteger(jobId) || jobId <= 0) {
      throw new BadRequestException('Invalid job opening id');
    }

    return this.db.withTransaction(async (client) => {
      const lockRes = await client.query(
        `SELECT jo.id, jo.job_code, jo.status, jo.application_form_config, mr.experience_level
         FROM job_openings jo
         JOIN manpower_requisitions mr ON mr.id = jo.requisition_id
         WHERE jo.id = $1
         FOR UPDATE OF jo`,
        [jobId],
      );
      const existing = lockRes.rows[0];
      if (!existing) {
        throw new NotFoundException(`Job opening #${jobId} not found`);
      }
      if (existing.status === 'ARCHIVED' || existing.status === 'CLOSED') {
        throw new ConflictException(
          `Cannot edit form config for ${existing.job_code} in status ${existing.status}`,
        );
      }

      const merged = resolveApplicationFormConfig(
        (existing.experience_level ?? 'ENTRY') as ExperienceLevel,
        {
          ...(existing.application_form_config ?? {}),
          ...overrides,
        },
      );

      const updateRes = await client.query(
        `UPDATE job_openings
         SET application_form_config = $1::jsonb,
             updated_at = NOW()
         WHERE id = $2
         RETURNING id, job_code, status, application_form_config, updated_at`,
        [JSON.stringify(merged), jobId],
      );

      return updateRes.rows[0];
    });
  }

  async updateJobStatus(
    actor: {
      employeeId: number;
      email: string;
      roleCode: string;
      departmentId: number;
      actorType: string;
    },
    jobId: number,
    payload: {
      status: JobOpeningStatus;
      expiresAt?: string;
      archiveReason?: string;
    },
  ) {
    if (!Number.isInteger(jobId) || jobId <= 0) {
      throw new BadRequestException('Invalid job opening id');
    }

    const nextStatus = payload?.status?.trim().toUpperCase() as JobOpeningStatus;
    if (!ALLOWED_JOB_STATUSES.includes(nextStatus)) {
      throw new BadRequestException(
        `status must be one of: ${ALLOWED_JOB_STATUSES.join(', ')}`,
      );
    }

    const newExpiresAt = payload?.expiresAt?.trim() || null;
    if (newExpiresAt) {
      parseStrictIsoDate(newExpiresAt, 'expiresAt');
    }

    const archiveReason = payload?.archiveReason?.trim() || null;
    if (
      nextStatus === 'ARCHIVED' &&
      (!archiveReason || archiveReason.length < 5)
    ) {
      throw new BadRequestException(
        'archiveReason (min 5 characters) is required when archiving a job opening',
      );
    }

    return this.db.withTransaction(async (client) => {
      const lockRes = await client.query(
        `SELECT
           id,
           job_code,
           status,
           vacancies,
           filled_count,
           published_at,
           (COALESCE($2::date, expires_at) < CURRENT_DATE) AS is_expired
         FROM job_openings
         WHERE id = $1
         FOR UPDATE`,
        [jobId, newExpiresAt],
      );

      const existing = lockRes.rows[0];
      if (!existing) {
        throw new NotFoundException(`Job opening #${jobId} not found`);
      }

      if (existing.status === 'ARCHIVED') {
        throw new ConflictException(
          `Job opening ${existing.job_code} is ARCHIVED and cannot be modified`,
        );
      }

      if (existing.status === nextStatus) {
        throw new ConflictException(
          `Job opening ${existing.job_code} is already in status ${nextStatus}`,
        );
      }

      if (
        existing.status === 'DRAFT' &&
        nextStatus !== 'OPEN' &&
        nextStatus !== 'ARCHIVED'
      ) {
        throw new BadRequestException(
          `A DRAFT job opening can only transition to OPEN or ARCHIVED`,
        );
      }

      if (nextStatus === 'OPEN') {
        if (existing.is_expired) {
          throw new BadRequestException(
            `Cannot publish ${existing.job_code} because expires_at is in the past`,
          );
        }
        if (Number(existing.filled_count) >= Number(existing.vacancies)) {
          throw new ConflictException(
            `Cannot open ${existing.job_code} because all ${existing.vacancies} vacancies are already filled`,
          );
        }
      }

      const updateRes = await client.query(
        `UPDATE job_openings
         SET status = $1::varchar,
             expires_at = COALESCE($2::date, expires_at),
             published_at = CASE
               WHEN $1::varchar = 'OPEN' THEN COALESCE(published_at, CURRENT_DATE)
               ELSE published_at
             END,
             archived_by_employee_id = CASE
               WHEN $1::varchar = 'ARCHIVED' THEN $3
               ELSE archived_by_employee_id
             END,
             archived_at = CASE
               WHEN $1::varchar = 'ARCHIVED' THEN NOW()
               ELSE archived_at
             END,
             archive_reason = CASE
               WHEN $1::varchar = 'ARCHIVED' THEN $4
               ELSE archive_reason
             END,
             updated_at = NOW()
         WHERE id = $5
         RETURNING *`,
        [nextStatus, newExpiresAt, actor.employeeId, archiveReason, jobId],
      );

      return updateRes.rows[0];
    });
  }

  async listInternalJobs(
    actor: {
      employeeId: number;
      roleCode: string;
      departmentId: number;
    },
    filters: { status?: string; departmentId?: string; requisitionId?: string },
  ) {
    const conditions: string[] = [];
    const params: any[] = [];

    if (actor.roleCode === 'DEPT_MANAGER') {
      params.push(actor.departmentId);
      conditions.push(`jo.department_id = $${params.length}`);
    } else if (filters.departmentId) {
      const deptId = Number(filters.departmentId);
      if (!Number.isInteger(deptId) || deptId <= 0) {
        throw new BadRequestException('departmentId must be a positive integer');
      }
      params.push(deptId);
      conditions.push(`jo.department_id = $${params.length}`);
    }

    if (filters.status) {
      const status = filters.status.trim().toUpperCase() as JobOpeningStatus;
      if (!ALLOWED_JOB_STATUSES.includes(status)) {
        throw new BadRequestException(
          `status must be one of: ${ALLOWED_JOB_STATUSES.join(', ')}`,
        );
      }
      params.push(status);
      conditions.push(`jo.status = $${params.length}`);
    }

    if (filters.requisitionId) {
      const reqId = Number(filters.requisitionId);
      if (!Number.isInteger(reqId) || reqId <= 0) {
        throw new BadRequestException(
          'requisitionId must be a positive integer',
        );
      }
      params.push(reqId);
      conditions.push(`jo.requisition_id = $${params.length}`);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(' AND ')}`
      : '';

    const res = await this.db.query(
      `SELECT
         jo.*,
         mr.requisition_code,
         mr.experience_level,
         d.name AS department_name,
         des.title AS designation_title,
         wl.name AS work_location_name,
         (jo.vacancies - jo.filled_count) AS remaining_vacancies
       FROM job_openings jo
       JOIN manpower_requisitions mr ON mr.id = jo.requisition_id
       JOIN departments d ON d.id = jo.department_id
       JOIN designations des ON des.id = jo.designation_id
       JOIN work_locations wl ON wl.id = jo.work_location_id
       ${whereClause}
       ORDER BY jo.created_at DESC`,
      params,
    );

    return res.rows;
  }

  async listPublicJobs(filters: {
    departmentId?: string;
    workLocationId?: string;
    employmentType?: string;
    workMode?: string;
    maxExperience?: string;
    search?: string;
  }) {
    const conditions: string[] = [
      `jo.status = 'OPEN'`,
      `jo.expires_at >= CURRENT_DATE`,
      `jo.filled_count < jo.vacancies`,
    ];
    const params: any[] = [];

    if (filters.departmentId !== undefined && filters.departmentId !== '') {
      const deptId = Number(filters.departmentId);
      if (!Number.isInteger(deptId) || deptId <= 0) {
        throw new BadRequestException('departmentId must be a positive integer');
      }
      params.push(deptId);
      conditions.push(`jo.department_id = $${params.length}`);
    }

    if (filters.workLocationId !== undefined && filters.workLocationId !== '') {
      const locId = Number(filters.workLocationId);
      if (!Number.isInteger(locId) || locId <= 0) {
        throw new BadRequestException(
          'workLocationId must be a positive integer',
        );
      }
      params.push(locId);
      conditions.push(`jo.work_location_id = $${params.length}`);
    }

    if (filters.employmentType !== undefined && filters.employmentType !== '') {
      const empType = filters.employmentType.trim().toUpperCase();
      if (!ALLOWED_EMPLOYMENT_TYPES.includes(empType as any)) {
        throw new BadRequestException(
          `employmentType must be one of: ${ALLOWED_EMPLOYMENT_TYPES.join(', ')}`,
        );
      }
      params.push(empType);
      conditions.push(`jo.employment_type = $${params.length}`);
    }

    if (filters.workMode !== undefined && filters.workMode !== '') {
      const mode = filters.workMode.trim().toUpperCase();
      if (!ALLOWED_WORK_MODES.includes(mode as any)) {
        throw new BadRequestException(
          `workMode must be one of: ${ALLOWED_WORK_MODES.join(', ')}`,
        );
      }
      params.push(mode);
      conditions.push(`jo.work_mode = $${params.length}`);
    }

    if (filters.maxExperience !== undefined && filters.maxExperience !== '') {
      const exp = Number(filters.maxExperience);
      if (Number.isNaN(exp) || exp < 0) {
        throw new BadRequestException(
          'maxExperience must be a non-negative number',
        );
      }
      params.push(exp);
      conditions.push(`jo.min_experience_years <= $${params.length}`);
    }

    if (filters.search !== undefined && filters.search.trim() !== '') {
      params.push(`%${filters.search.trim()}%`);
      conditions.push(
        `(jo.title ILIKE $${params.length} OR jo.description ILIKE $${params.length})`,
      );
    }

    const res = await this.db.query(
      `SELECT
         jo.id,
         jo.job_code,
         jo.title,
         jo.employment_type,
         jo.work_mode,
         jo.department_id,
         d.name AS department_name,
         jo.designation_id,
         des.title AS designation_title,
         jo.work_location_id,
         wl.name AS work_location_name,
         jo.required_skills,
         jo.preferred_skills,
         jo.eligibility_criteria,
         jo.min_experience_years,
         jo.max_experience_years,
         jo.max_notice_period_days,
         jo.min_ctc,
         jo.max_ctc,
         (jo.vacancies - jo.filled_count) AS remaining_vacancies,
         jo.published_at,
         jo.expires_at
       FROM job_openings jo
       JOIN departments d ON d.id = jo.department_id
       JOIN designations des ON des.id = jo.designation_id
       JOIN work_locations wl ON wl.id = jo.work_location_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY jo.published_at DESC, jo.id DESC`,
      params,
    );

    return res.rows;
  }

  async getPublicJobById(jobId: number) {
    if (!Number.isInteger(jobId) || jobId <= 0) {
      throw new BadRequestException('Invalid job opening id');
    }

    const res = await this.db.query(
      `SELECT
         jo.id,
         jo.job_code,
         jo.title,
         jo.description,
         jo.employment_type,
         jo.work_mode,
         jo.department_id,
         d.name AS department_name,
         jo.designation_id,
         des.title AS designation_title,
         jo.work_location_id,
         wl.name AS work_location_name,
         jo.required_skills,
         jo.preferred_skills,
         jo.eligibility_criteria,
         jo.min_experience_years,
         jo.max_experience_years,
         jo.max_notice_period_days,
         jo.min_ctc,
         jo.max_ctc,
         jo.application_form_config,
         (jo.vacancies - jo.filled_count) AS remaining_vacancies,
         jo.published_at,
         jo.expires_at
       FROM job_openings jo
       JOIN departments d ON d.id = jo.department_id
       JOIN designations des ON des.id = jo.designation_id
       JOIN work_locations wl ON wl.id = jo.work_location_id
       WHERE jo.id = $1
         AND jo.status = 'OPEN'
         AND jo.expires_at >= CURRENT_DATE
         AND jo.filled_count < jo.vacancies`,
      [jobId],
    );

    const job = res.rows[0];
    if (!job) {
      throw new NotFoundException(
        `Active job opening #${jobId} not found or no longer accepting applications`,
      );
    }

    return job;
  }
}