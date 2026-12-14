import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ForbiddenException, 
  StreamableFile,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import {
  ALLOWED_SOURCE_CHANNELS,
  ApplicationFormConfig,
  CONFIGURABLE_APPLICATION_FIELDS,
  ConfigurableApplicationField,
  DEFAULT_FORM_CONFIG_BY_LEVEL,
  resolveApplicationFormConfig,
  SourceChannel,
  ApplicationStatus,
  ALLOWED_APPLICATION_STATUSES,
  APPLICATION_STATUS_TRANSITIONS,
} from '../common/recruitment.constants';

export interface CandidateActor {
  candidateId: number;
  email: string;
  fullName: string;
  actorType: string;
}

export interface ApplyJobPayload {
  fullName?: string;
  sourceChannel?: string;
  phone?: string;
  currentCity?: string;
  highestQualification?: string;
  branch?: string;
  collegeName?: string;
  graduationYear?: number | string;
  tenthPercentage?: number | string;
  twelfthOrDiplomaPercentage?: number | string;
  cgpa?: number | string;
  activeBacklogs?: number | string;
  skills?: string | string[];
  totalExperienceYears?: number | string;
  currentCompany?: string;
  currentCtc?: number | string;
  expectedCtc?: number | string;
  noticePeriodDays?: number | string;
  linkedinUrl?: string;
  githubUrl?: string;
}

@Injectable()
export class ApplicationsService {
  constructor(private readonly db: DatabaseService) {}

  private toNullableString(raw: unknown): string | null {
    if (raw === undefined || raw === null) return null;
    const trimmed = String(raw).trim();
    return trimmed === '' ? null : trimmed;
  }

  private toNullableNumber(raw: unknown, field: string): number | null {
    const str = this.toNullableString(raw);
    if (str === null) return null;
    const num = Number(str);
    if (Number.isNaN(num)) {
      throw new BadRequestException(`${field} must be a valid number`);
    }
    return num;
  }

  private parseSkills(raw: unknown): string[] | null {
    if (raw === undefined || raw === null) return null;

    let items: unknown[] = [];
    if (Array.isArray(raw)) {
      items = raw;
    } else {
      const str = String(raw).trim();
      if (str === '') return null;
      if (str.startsWith('[')) {
        try {
          const parsed = JSON.parse(str);
          if (!Array.isArray(parsed)) {
            throw new BadRequestException('skills must be an array or comma-separated list');
          }
          items = parsed;
        } catch (err) {
          if (err instanceof BadRequestException) throw err;
          throw new BadRequestException('Invalid JSON format for skills');
        }
      } else {
        items = str.split(',');
      }
    }

    const seen = new Set<string>();
    const normalized: string[] = [];
    for (const item of items) {
      const cleaned = String(item ?? '').trim();
      const key = cleaned.toLowerCase();
      if (cleaned.length > 0 && !seen.has(key)) {
        seen.add(key);
        normalized.push(cleaned);
      }
    }

    return normalized.length > 0 ? normalized : null;
  }

  private buildPdfStream(fileName: string | null, data: Buffer): StreamableFile {
    const safeName = (fileName || 'resume.pdf').replace(/["\\]/g, '_');
    return new StreamableFile(data, {
      type: 'application/pdf',
      disposition: `inline; filename="${safeName}"`,
      length: data.length,
    });
  }

  async applyToJob(
    candidate: CandidateActor,
    jobId: number,
    payload: ApplyJobPayload,
    resumeFile?: Express.Multer.File,
  ) {
    if (!Number.isInteger(jobId) || jobId <= 0) {
      throw new BadRequestException('Invalid job id');
    }

    // 1. Binary security check (%PDF- magic bytes)
    if (!resumeFile?.buffer?.length) {
      throw new BadRequestException('Resume PDF file is required');
    }
    if (
      resumeFile.mimetype !== 'application/pdf' ||
      resumeFile.buffer.subarray(0, 5).toString('ascii') !== '%PDF-'
    ) {
      throw new BadRequestException('Only valid PDF documents are accepted');
    }

    const sourceChannel = (
      payload?.sourceChannel ?? 'CAREER_PORTAL'
    ).trim().toUpperCase() as SourceChannel;

    if (!ALLOWED_SOURCE_CHANNELS.includes(sourceChannel)) {
      throw new BadRequestException(
        `sourceChannel must be one of: ${ALLOWED_SOURCE_CHANNELS.join(', ')}`,
      );
    }

    const fullName = this.toNullableString(payload?.fullName);
    const sanitizedFileName = resumeFile.originalname
      .replace(/[^\w.\-() ]+/g, '_')
      .slice(0, 255);

    return this.db.withTransaction(async (client) => {
      // 2. Lock candidate row
      const candRes = await client.query(
        `SELECT * FROM candidates WHERE id = $1 FOR UPDATE`,
        [candidate.candidateId],
      );
      const existingCandidate = candRes.rows[0];
      if (!existingCandidate) {
        throw new NotFoundException('Candidate profile not found');
      }

      // 3. Lock job opening & verify status, expiry, and capacity
      const jobRes = await client.query(
        `SELECT
           id,
           job_code,
           title,
           status,
           application_form_config,
           vacancies,
           filled_count,
           min_experience_years,
           max_experience_years,
           max_ctc,
           expires_at,
           (expires_at < CURRENT_DATE) AS is_expired
         FROM job_openings
         WHERE id = $1
         FOR UPDATE`,
        [jobId],
      );
      const job = jobRes.rows[0];
      if (!job) {
        throw new NotFoundException(`Job opening #${jobId} not found`);
      }
      if (job.status !== 'OPEN') {
        throw new ConflictException(
          `Job ${job.job_code} is not accepting applications (status: ${job.status})`,
        );
      }
      if (job.is_expired) {
        throw new ConflictException(
          `Job ${job.job_code} expired on ${job.expires_at}`,
        );
      }
      if (Number(job.filled_count) >= Number(job.vacancies)) {
        throw new ConflictException(
          `All vacancies for job ${job.job_code} have already been filled`,
        );
      }

      // 4. Block duplicate application
      const dupRes = await client.query(
        `SELECT application_code, status
         FROM job_applications
         WHERE job_opening_id = $1 AND candidate_id = $2`,
        [jobId, candidate.candidateId],
      );
      if (dupRes.rows[0]) {
        throw new ConflictException(
          `Already applied to ${job.job_code} (${dupRes.rows[0].application_code}, status: ${dupRes.rows[0].status})`,
        );
      }

      // 5. Option A: Allowlist & strip HIDDEN/unknown fields, enforce REQUIRED rules
      const formConfig: ApplicationFormConfig =
        job.application_form_config &&
        Object.keys(job.application_form_config).length > 0
          ? resolveApplicationFormConfig('ENTRY', job.application_form_config)
          : DEFAULT_FORM_CONFIG_BY_LEVEL.ENTRY;

      const pick = <T>(
        field: ConfigurableApplicationField,
        parser: () => T | null,
      ): T | null => (formConfig[field] === 'HIDDEN' ? null : parser());

      const cleaned: Record<ConfigurableApplicationField, unknown> = {
        phone: pick('phone', () => this.toNullableString(payload?.phone)),
        currentCity: pick('currentCity', () =>
          this.toNullableString(payload?.currentCity),
        ),
        highestQualification: pick('highestQualification', () =>
          this.toNullableString(payload?.highestQualification),
        ),
        branch: pick('branch', () => this.toNullableString(payload?.branch)),
        collegeName: pick('collegeName', () =>
          this.toNullableString(payload?.collegeName),
        ),
        graduationYear: pick('graduationYear', () =>
          this.toNullableNumber(payload?.graduationYear, 'graduationYear'),
        ),
        tenthPercentage: pick('tenthPercentage', () =>
          this.toNullableNumber(payload?.tenthPercentage, 'tenthPercentage'),
        ),
        twelfthOrDiplomaPercentage: pick('twelfthOrDiplomaPercentage', () =>
          this.toNullableNumber(
            payload?.twelfthOrDiplomaPercentage,
            'twelfthOrDiplomaPercentage',
          ),
        ),
        cgpa: pick('cgpa', () =>
          this.toNullableNumber(payload?.cgpa, 'cgpa'),
        ),
        activeBacklogs: pick('activeBacklogs', () =>
          this.toNullableNumber(payload?.activeBacklogs, 'activeBacklogs'),
        ),
        skills: pick('skills', () => this.parseSkills(payload?.skills)),
        totalExperienceYears: pick('totalExperienceYears', () =>
          this.toNullableNumber(
            payload?.totalExperienceYears,
            'totalExperienceYears',
          ),
        ),
        currentCompany: pick('currentCompany', () =>
          this.toNullableString(payload?.currentCompany),
        ),
        currentCtc: pick('currentCtc', () =>
          this.toNullableNumber(payload?.currentCtc, 'currentCtc'),
        ),
        expectedCtc: pick('expectedCtc', () =>
          this.toNullableNumber(payload?.expectedCtc, 'expectedCtc'),
        ),
        noticePeriodDays: pick('noticePeriodDays', () =>
          this.toNullableNumber(payload?.noticePeriodDays, 'noticePeriodDays'),
        ),
        linkedinUrl: pick('linkedinUrl', () =>
          this.toNullableString(payload?.linkedinUrl),
        ),
        githubUrl: pick('githubUrl', () =>
          this.toNullableString(payload?.githubUrl),
        ),
      };

      const existingSkills =
        Array.isArray(existingCandidate.skills) &&
        existingCandidate.skills.length > 0
          ? existingCandidate.skills
          : null;

      const existingProfileMap: Record<ConfigurableApplicationField, unknown> =
        {
          phone: existingCandidate.phone,
          currentCity: existingCandidate.current_city,
          highestQualification: existingCandidate.highest_qualification,
          branch: existingCandidate.branch,
          collegeName: existingCandidate.college_name,
          graduationYear: existingCandidate.graduation_year,
          tenthPercentage: existingCandidate.tenth_percentage,
          twelfthOrDiplomaPercentage:
            existingCandidate.twelfth_or_diploma_percentage,
          cgpa: existingCandidate.cgpa,
          activeBacklogs: existingCandidate.active_backlogs,
          skills: existingSkills,
          totalExperienceYears: existingCandidate.total_experience_years,
          currentCompany: existingCandidate.current_company,
          currentCtc: existingCandidate.current_ctc,
          expectedCtc: existingCandidate.expected_ctc,
          noticePeriodDays: existingCandidate.notice_period_days,
          linkedinUrl: existingCandidate.linkedin_url,
          githubUrl: existingCandidate.github_url,
        };

      const missingRequired = CONFIGURABLE_APPLICATION_FIELDS.filter(
        (field) =>
          formConfig[field] === 'REQUIRED' &&
          cleaned[field] === null &&
          (existingProfileMap[field] === null ||
            existingProfileMap[field] === undefined),
      );

      if (missingRequired.length > 0) {
        throw new BadRequestException(
          `Missing required fields for ${job.job_code}: ${missingRequired.join(', ')}`,
        );
      }

      // 6. Sync allowed fields to candidate profile (PostgreSQL CHECK constraints validate bounds)
      const skillsJson =
        cleaned.skills !== null ? JSON.stringify(cleaned.skills) : null;

      const updatedCandRes = await client.query(
        `UPDATE candidates
         SET full_name = COALESCE($1, full_name),
             phone = COALESCE($2, phone),
             current_city = COALESCE($3, current_city),
             highest_qualification = COALESCE($4, highest_qualification),
             branch = COALESCE($5, branch),
             college_name = COALESCE($6, college_name),
             graduation_year = COALESCE($7, graduation_year),
             tenth_percentage = COALESCE($8, tenth_percentage),
             twelfth_or_diploma_percentage = COALESCE($9, twelfth_or_diploma_percentage),
             cgpa = COALESCE($10, cgpa),
             active_backlogs = COALESCE($11, active_backlogs),
             skills = COALESCE($12::jsonb, skills),
             total_experience_years = COALESCE($13, total_experience_years),
             current_company = COALESCE($14, current_company),
             current_ctc = COALESCE($15, current_ctc),
             expected_ctc = COALESCE($16, expected_ctc),
             notice_period_days = COALESCE($17, notice_period_days),
             linkedin_url = COALESCE($18, linkedin_url),
             github_url = COALESCE($19, github_url),
             updated_at = NOW()
         WHERE id = $20
         RETURNING full_name, total_experience_years, expected_ctc, active_backlogs`,
        [
          fullName,
          cleaned.phone,
          cleaned.currentCity,
          cleaned.highestQualification,
          cleaned.branch,
          cleaned.collegeName,
          cleaned.graduationYear,
          cleaned.tenthPercentage,
          cleaned.twelfthOrDiplomaPercentage,
          cleaned.cgpa,
          cleaned.activeBacklogs,
          skillsJson,
          cleaned.totalExperienceYears,
          cleaned.currentCompany,
          cleaned.currentCtc,
          cleaned.expectedCtc,
          cleaned.noticePeriodDays,
          cleaned.linkedinUrl,
          cleaned.githubUrl,
          candidate.candidateId,
        ],
      );
      const effectiveProfile = updatedCandRes.rows[0];

      // 7. Compute non-blocking HR screening red flags
      const redFlags: string[] = [];
      const effectiveExp = Number(effectiveProfile.total_experience_years ?? 0);
      const minRequiredExp = Number(job.min_experience_years ?? 0);

      if (effectiveExp < minRequiredExp) {
        redFlags.push(
          `EXPERIENCE_BELOW_MIN: ${effectiveExp} yrs < ${minRequiredExp} yrs required`,
        );
      }
      if (
        job.max_experience_years !== null &&
        effectiveExp > Number(job.max_experience_years)
      ) {
        redFlags.push(
          `EXPERIENCE_ABOVE_MAX: ${effectiveExp} yrs > ${job.max_experience_years} yrs range`,
        );
      }
      if (Number(effectiveProfile.active_backlogs ?? 0) > 0) {
        redFlags.push(
          `ACTIVE_BACKLOGS_PRESENT: ${effectiveProfile.active_backlogs}`,
        );
      }
      if (
        effectiveProfile.expected_ctc !== null &&
        job.max_ctc !== null &&
        Number(effectiveProfile.expected_ctc) > Number(job.max_ctc)
      ) {
        redFlags.push(
          `EXPECTED_CTC_ABOVE_BUDGET: ${effectiveProfile.expected_ctc} > ${job.max_ctc}`,
        );
      }

      // 8. Insert job_applications + BYTEA resume + initial status history
      const seqRes = await client.query(
        `SELECT nextval('job_applications_id_seq') AS next_id`,
      );
      const nextId = Number(seqRes.rows[0].next_id);
      const year = new Date().getUTCFullYear();
      const applicationCode = `APP-${year}-${String(nextId).padStart(4, '0')}`;

      const insertRes = await client.query(
        `INSERT INTO job_applications (
           id,
           application_code,
           job_opening_id,
           candidate_id,
           source_channel,
           resume_file_name,
           resume_data,
           status,
           current_round,
           red_flags
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'APPLIED', 0, $8::jsonb)
         RETURNING
           id,
           application_code,
           job_opening_id,
           candidate_id,
           source_channel,
           resume_file_name,
           (resume_data IS NOT NULL) AS has_resume,
           status,
           current_round,
           red_flags,
           applied_at,
           updated_at`,
        [
          nextId,
          applicationCode,
          jobId,
          candidate.candidateId,
          sourceChannel,
          sanitizedFileName,
          resumeFile.buffer,
          JSON.stringify(redFlags),
        ],
      );

      await client.query(
        `INSERT INTO application_status_history (
           job_application_id,
           from_status,
           to_status,
           changed_by_candidate_id,
           red_flags_snapshot
         )
         VALUES ($1, NULL, 'APPLIED', $2, $3::jsonb)`,
        [nextId, candidate.candidateId, JSON.stringify(redFlags)],
      );

      return {
        ...insertRes.rows[0],
        candidate_full_name: effectiveProfile.full_name,
        job_code: job.job_code,
        job_title: job.title,
      };
    });
  }

  async getMyApplications(candidate: CandidateActor) {
    const res = await this.db.query(
      `SELECT
         ja.id,
         ja.application_code,
         ja.job_opening_id,
         jo.job_code,
         jo.title AS job_title,
         jo.employment_type,
         jo.work_mode,
         jo.status AS job_status,
         d.name AS department_name,
         wl.name AS work_location_name,
         ja.source_channel,
         ja.resume_file_name,
         (ja.resume_data IS NOT NULL) AS has_resume,
         ja.status,
         ja.current_round,
         ja.applied_at,
         ja.updated_at,
         COALESCE(
           (
             SELECT jsonb_agg(
               jsonb_build_object(
                 'id', ash.id,
                 'from_status', ash.from_status,
                 'to_status', ash.to_status,
                 'override_reason', ash.override_reason,
                 'created_at', ash.created_at
               )
               ORDER BY ash.created_at ASC, ash.id ASC
             )
             FROM application_status_history ash
             WHERE ash.job_application_id = ja.id
           ),
           '[]'::jsonb
         ) AS status_history
       FROM job_applications ja
       JOIN job_openings jo ON jo.id = ja.job_opening_id
       JOIN departments d ON d.id = jo.department_id
       JOIN work_locations wl ON wl.id = jo.work_location_id
       WHERE ja.candidate_id = $1
       ORDER BY ja.applied_at DESC`,
      [candidate.candidateId],
    );

    return res.rows;
  }

    async downloadMyResume(
    candidate: CandidateActor,
    applicationId: number,
  ): Promise<StreamableFile> {
    if (!Number.isInteger(applicationId) || applicationId <= 0) {
      throw new BadRequestException('Invalid application id');
    }

    const res = await this.db.query(
      `SELECT id, candidate_id, resume_file_name, resume_data
       FROM job_applications
       WHERE id = $1`,
      [applicationId],
    );

    const row = res.rows[0];
    if (!row) {
      throw new NotFoundException(`Application #${applicationId} not found`);
    }
    if (Number(row.candidate_id) !== candidate.candidateId) {
      throw new ForbiddenException(
        'You can only download resumes from your own applications',
      );
    }
    if (!row.resume_data) {
      throw new NotFoundException('No resume file stored for this application');
    }

    return this.buildPdfStream(row.resume_file_name, row.resume_data);
  }

  async replaceMyResume(
    candidate: CandidateActor,
    applicationId: number,
    resumeFile?: Express.Multer.File,
  ) {
    if (!Number.isInteger(applicationId) || applicationId <= 0) {
      throw new BadRequestException('Invalid application id');
    }
    if (!resumeFile?.buffer?.length) {
      throw new BadRequestException('Resume PDF file is required');
    }
    if (
      resumeFile.mimetype !== 'application/pdf' ||
      resumeFile.buffer.subarray(0, 5).toString('ascii') !== '%PDF-'
    ) {
      throw new BadRequestException('Only valid PDF documents are accepted');
    }

    const sanitizedFileName = resumeFile.originalname
      .replace(/[^\w.\-() ]+/g, '_')
      .slice(0, 255);

    return this.db.withTransaction(async (client) => {
      const lockRes = await client.query(
        `SELECT id, application_code, candidate_id, status
         FROM job_applications
         WHERE id = $1
         FOR UPDATE`,
        [applicationId],
      );

      const existing = lockRes.rows[0];
      if (!existing) {
        throw new NotFoundException(`Application #${applicationId} not found`);
      }
      if (Number(existing.candidate_id) !== candidate.candidateId) {
        throw new ForbiddenException(
          'You can only update resumes on your own applications',
        );
      }
      if (existing.status !== 'APPLIED') {
        throw new ConflictException(
          `Cannot replace resume once application ${existing.application_code} has moved to ${existing.status}`,
        );
      }

      const updateRes = await client.query(
        `UPDATE job_applications
         SET resume_file_name = $1,
             resume_data = $2,
             updated_at = NOW()
         WHERE id = $3
         RETURNING
           id,
           application_code,
           resume_file_name,
           (resume_data IS NOT NULL) AS has_resume,
           status,
           updated_at`,
        [sanitizedFileName, resumeFile.buffer, applicationId],
      );

      return updateRes.rows[0];
    });
  }

  async downloadInternalResume(
    actor: {
      employeeId: number;
      roleCode: string;
      departmentId: number;
    },
    applicationId: number,
  ): Promise<StreamableFile> {
    if (!Number.isInteger(applicationId) || applicationId <= 0) {
      throw new BadRequestException('Invalid application id');
    }

    const res = await this.db.query(
      `SELECT
         ja.id,
         ja.resume_file_name,
         ja.resume_data,
         jo.department_id
       FROM job_applications ja
       JOIN job_openings jo ON jo.id = ja.job_opening_id
       WHERE ja.id = $1`,
      [applicationId],
    );

    const row = res.rows[0];
    if (!row) {
      throw new NotFoundException(`Application #${applicationId} not found`);
    }
    if (
      actor.roleCode === 'DEPT_MANAGER' &&
      Number(row.department_id) !== actor.departmentId
    ) {
      throw new ForbiddenException(
        'Department managers can only view resumes for their own department',
      );
    }
    if (!row.resume_data) {
      throw new NotFoundException('No resume file stored for this application');
    }

    return this.buildPdfStream(row.resume_file_name, row.resume_data);
  }

  async listInternalApplications(
    actor: {
      employeeId: number;
      roleCode: string;
      departmentId: number;
    },
    filters: {
      jobOpeningId?: string;
      departmentId?: string;
      status?: string;
      hasRedFlags?: string;
      branch?: string;
      skill?: string;
      minCgpa?: string;
      maxBacklogs?: string;
      search?: string;
    },
  ) {
    const conditions: string[] = [];
    const params: any[] = [];

    // Department managers only see applications for their own department
    if (actor.roleCode === 'DEPT_MANAGER') {
      params.push(actor.departmentId);
      conditions.push(`jo.department_id = $${params.length}`);
    } else if (filters.departmentId !== undefined && filters.departmentId !== '') {
      const deptId = Number(filters.departmentId);
      if (!Number.isInteger(deptId) || deptId <= 0) {
        throw new BadRequestException('departmentId must be a positive integer');
      }
      params.push(deptId);
      conditions.push(`jo.department_id = $${params.length}`);
    }

    if (filters.jobOpeningId !== undefined && filters.jobOpeningId !== '') {
      const jobId = Number(filters.jobOpeningId);
      if (!Number.isInteger(jobId) || jobId <= 0) {
        throw new BadRequestException('jobOpeningId must be a positive integer');
      }
      params.push(jobId);
      conditions.push(`ja.job_opening_id = $${params.length}`);
    }

    if (filters.status !== undefined && filters.status !== '') {
      const normalizedStatus = filters.status
        .trim()
        .toUpperCase() as ApplicationStatus;
      if (!ALLOWED_APPLICATION_STATUSES.includes(normalizedStatus)) {
        throw new BadRequestException(
          `status must be one of: ${ALLOWED_APPLICATION_STATUSES.join(', ')}`,
        );
      }
      params.push(normalizedStatus);
      conditions.push(`ja.status = $${params.length}`);
    }

    if (filters.hasRedFlags !== undefined && filters.hasRedFlags !== '') {
      const flag = filters.hasRedFlags.trim().toLowerCase();
      if (flag === 'true') {
        conditions.push(`jsonb_array_length(ja.red_flags) > 0`);
      } else if (flag === 'false') {
        conditions.push(`jsonb_array_length(ja.red_flags) = 0`);
      } else {
        throw new BadRequestException('hasRedFlags must be true or false');
      }
    }

    if (filters.branch !== undefined && filters.branch.trim() !== '') {
      params.push(`%${filters.branch.trim()}%`);
      conditions.push(`c.branch ILIKE $${params.length}`);
    }

    if (filters.skill !== undefined && filters.skill.trim() !== '') {
      params.push(filters.skill.trim());
      conditions.push(
        `EXISTS (
          SELECT 1
          FROM jsonb_array_elements_text(c.skills) AS s(val)
          WHERE LOWER(s.val) = LOWER($${params.length})
        )`,
      );
    }

    if (filters.minCgpa !== undefined && filters.minCgpa !== '') {
      const cgpa = Number(filters.minCgpa);
      if (Number.isNaN(cgpa) || cgpa < 0) {
        throw new BadRequestException('minCgpa must be a non-negative number');
      }
      params.push(cgpa);
      conditions.push(`c.cgpa >= $${params.length}`);
    }

    if (filters.maxBacklogs !== undefined && filters.maxBacklogs !== '') {
      const backlogs = Number(filters.maxBacklogs);
      if (!Number.isInteger(backlogs) || backlogs < 0) {
        throw new BadRequestException(
          'maxBacklogs must be a non-negative integer',
        );
      }
      params.push(backlogs);
      conditions.push(`COALESCE(c.active_backlogs, 0) <= $${params.length}`);
    }

    if (filters.search !== undefined && filters.search.trim() !== '') {
      params.push(`%${filters.search.trim()}%`);
      conditions.push(
        `(c.full_name ILIKE $${params.length} OR c.email ILIKE $${params.length} OR ja.application_code ILIKE $${params.length})`,
      );
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const res = await this.db.query(
      `SELECT
         ja.id,
         ja.application_code,
         ja.job_opening_id,
         jo.job_code,
         jo.title AS job_title,
         jo.department_id,
         d.name AS department_name,
         ja.candidate_id,
         c.full_name AS candidate_full_name,
         c.email AS candidate_email,
         c.phone AS candidate_phone,
         c.current_city,
         c.highest_qualification,
         c.branch,
         c.college_name,
         c.graduation_year,
         c.tenth_percentage,
         c.twelfth_or_diploma_percentage,
         c.cgpa,
         c.active_backlogs,
         c.skills,
         c.total_experience_years,
         c.current_company,
         c.expected_ctc,
         c.notice_period_days,
         c.linkedin_url,
         c.github_url,
         ja.source_channel,
         ja.resume_file_name,
         (ja.resume_data IS NOT NULL) AS has_resume,
         ja.status,
         ja.current_round,
         ja.red_flags,
         ja.applied_at,
         ja.updated_at
       FROM job_applications ja
       JOIN job_openings jo ON jo.id = ja.job_opening_id
       JOIN departments d ON d.id = jo.department_id
       JOIN candidates c ON c.id = ja.candidate_id
       ${whereClause}
       ORDER BY ja.applied_at DESC`,
      params,
    );

    return res.rows;
  }

  async getInternalApplicationById(
    actor: {
      employeeId: number;
      roleCode: string;
      departmentId: number;
    },
    applicationId: number,
  ) {
    if (!Number.isInteger(applicationId) || applicationId <= 0) {
      throw new BadRequestException('Invalid application id');
    }

    const res = await this.db.query(
      `SELECT
         ja.id,
         ja.application_code,
         ja.job_opening_id,
         jo.job_code,
         jo.title AS job_title,
         jo.department_id,
         d.name AS department_name,
         ja.candidate_id,
         c.full_name AS candidate_full_name,
         c.email AS candidate_email,
         c.phone AS candidate_phone,
         c.current_city,
         c.highest_qualification,
         c.branch,
         c.college_name,
         c.graduation_year,
         c.tenth_percentage,
         c.twelfth_or_diploma_percentage,
         c.cgpa,
         c.active_backlogs,
         c.skills,
         c.total_experience_years,
         c.current_company,
         c.current_ctc,
         c.expected_ctc,
         c.notice_period_days,
         c.linkedin_url,
         c.github_url,
         ja.source_channel,
         ja.resume_file_name,
         (ja.resume_data IS NOT NULL) AS has_resume,
         ja.status,
         ja.current_round,
         ja.red_flags,
         ja.applied_at,
         ja.updated_at,
         COALESCE(
           (
             SELECT jsonb_agg(
               jsonb_build_object(
                 'id', ash.id,
                 'from_status', ash.from_status,
                 'to_status', ash.to_status,
                 'changed_by_employee_id', ash.changed_by_employee_id,
                 'changed_by_employee_name', emp.full_name,
                 'changed_by_candidate_id', ash.changed_by_candidate_id,
                 'override_reason', ash.override_reason,
                 'red_flags_snapshot', ash.red_flags_snapshot,
                 'created_at', ash.created_at
               )
               ORDER BY ash.created_at ASC, ash.id ASC
             )
             FROM application_status_history ash
             LEFT JOIN employees emp ON emp.id = ash.changed_by_employee_id
             WHERE ash.job_application_id = ja.id
           ),
           '[]'::jsonb
         ) AS status_history
       FROM job_applications ja
       JOIN job_openings jo ON jo.id = ja.job_opening_id
       JOIN departments d ON d.id = jo.department_id
       JOIN candidates c ON c.id = ja.candidate_id
       WHERE ja.id = $1`,
      [applicationId],
    );

    const row = res.rows[0];
    if (!row) {
      throw new NotFoundException(`Application #${applicationId} not found`);
    }

    if (
      actor.roleCode === 'DEPT_MANAGER' &&
      Number(row.department_id) !== actor.departmentId
    ) {
      throw new ForbiddenException(
        'Department managers can only view applications for their own department',
      );
    }

    return row;
  }

async updateApplicationStatus(
    actor: {
      employeeId: number;
      roleCode: string;
      departmentId: number;
    },
    applicationId: number,
    payload: {
      status: ApplicationStatus;
      overrideReason?: string;
    },
  ) {
    if (!Number.isInteger(applicationId) || applicationId <= 0) {
      throw new BadRequestException('Invalid application id');
    }

    const nextStatus = payload?.status?.trim().toUpperCase() as ApplicationStatus;
    if (!ALLOWED_APPLICATION_STATUSES.includes(nextStatus)) {
      throw new BadRequestException(
        `status must be one of: ${ALLOWED_APPLICATION_STATUSES.join(', ')}`,
      );
    }

    const overrideReason = payload?.overrideReason?.trim() || null;

    return this.db.withTransaction(async (client) => {
      // 1. Lock application row
      const appRes = await client.query(
        `SELECT
           ja.id,
           ja.application_code,
           ja.job_opening_id,
           ja.candidate_id,
           ja.status AS current_status,
           ja.current_round,
           ja.red_flags
         FROM job_applications ja
         WHERE ja.id = $1
         FOR UPDATE`,
        [applicationId],
      );

      const app = appRes.rows[0];
      if (!app) {
        throw new NotFoundException(`Application #${applicationId} not found`);
      }

      // 2. Lock parent job opening row for department check & slot release if needed
      const jobRes = await client.query(
        `SELECT
           id,
           job_code,
           department_id,
           status AS job_status,
           vacancies,
           filled_count
         FROM job_openings
         WHERE id = $1
         FOR UPDATE`,
        [app.job_opening_id],
      );
      const job = jobRes.rows[0];

      if (
        actor.roleCode === 'DEPT_MANAGER' &&
        Number(job.department_id) !== actor.departmentId
      ) {
        throw new ForbiddenException(
          'Department managers can only update applications for their own department',
        );
      }

      const currentStatus = app.current_status as ApplicationStatus;
      if (currentStatus === nextStatus) {
        throw new ConflictException(
          `Application ${app.application_code} is already in status ${nextStatus}`,
        );
      }

      // 3. Enforce valid screening/triage transitions
      const allowedNext = APPLICATION_STATUS_TRANSITIONS[currentStatus] ?? [];
      if (!allowedNext.includes(nextStatus)) {
        throw new BadRequestException(
          `Cannot transition application ${app.application_code} from ${currentStatus} to ${nextStatus}. Allowed next statuses: ${allowedNext.length ? allowedNext.join(', ') : 'none (terminal state)'}`,
        );
      }

      // 4. Require overrideReason when shortlisting with red_flags or when rejecting/archiving
      const redFlags: string[] = Array.isArray(app.red_flags)
        ? app.red_flags
        : [];

      if (
        redFlags.length > 0 &&
        nextStatus === 'APPLICATION_SHORTLISTED' &&
        (!overrideReason || overrideReason.length < 5)
      ) {
        throw new BadRequestException(
          `overrideReason (min 5 characters) is required to shortlist ${app.application_code} because red_flags are present: ${redFlags.join('; ')}`,
        );
      }

      if (
        (nextStatus === 'REJECTED' || nextStatus === 'ARCHIVED') &&
        (!overrideReason || overrideReason.length < 5)
      ) {
        throw new BadRequestException(
          `overrideReason (min 5 characters) is required when setting status to ${nextStatus}`,
        );
      }

      // 5. Release reserved vacancy if a previously SELECTED candidate is rejected/archived
      let updatedJob = job;
      if (['SELECTED', 'ONBOARDED'].includes(currentStatus)) {
        const jobUpdateRes = await client.query(
          `UPDATE job_openings
           SET filled_count = GREATEST(filled_count - 1, 0),
               updated_at = NOW()
           WHERE id = $1
           RETURNING id, job_code, status AS job_status, vacancies, filled_count`,
          [job.id],
        );
        updatedJob = jobUpdateRes.rows[0];
      }

      // 6. Update job_applications
      const updateAppRes = await client.query(
        `UPDATE job_applications
         SET status = $1,
             updated_at = NOW()
         WHERE id = $2
         RETURNING
           id,
           application_code,
           job_opening_id,
           candidate_id,
           source_channel,
           resume_file_name,
           (resume_data IS NOT NULL) AS has_resume,
           status,
           current_round,
           red_flags,
           applied_at,
           updated_at`,
        [nextStatus, applicationId],
      );

      // 7. Append audit entry to application_status_history
      await client.query(
        `INSERT INTO application_status_history (
           job_application_id,
           from_status,
           to_status,
           changed_by_employee_id,
           override_reason,
           red_flags_snapshot
         )
         VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
        [
          applicationId,
          currentStatus,
          nextStatus,
          actor.employeeId,
          overrideReason,
          JSON.stringify(redFlags),
        ],
      );

      return {
        ...updateAppRes.rows[0],
        job_opening: updatedJob,
      };
    });
  }
}