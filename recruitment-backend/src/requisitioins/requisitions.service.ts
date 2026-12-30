import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import {
  ALLOWED_EMPLOYMENT_TYPES,
  ALLOWED_EXPERIENCE_LEVELS,
  ALLOWED_PRIORITIES,
  ALLOWED_REQUISITION_STATUSES,
  ALLOWED_REQUISITION_TYPES,
  ALLOWED_WORK_MODES,
  ExperienceLevel,
  parseStrictIsoDate,
  RequisitionStatus,
} from '../common/recruitment.constants';

export interface InternalActor {
  employeeId: number;
  email: string;
  roleCode: string;
  departmentId: number;
  actorType: string;
}

@Injectable()
export class RequisitionsService {
  constructor(private readonly db: DatabaseService) {}

  async getLookups() {
    const [deptRes, desigRes, locRes] = await Promise.all([
      this.db.query(
        `SELECT id, dept_code, name FROM departments WHERE is_active = TRUE ORDER BY name ASC`,
      ),
      this.db.query(
        `SELECT id, code, title, level_rank FROM designations WHERE is_active = TRUE ORDER BY level_rank ASC, title ASC`,
      ),
      this.db.query(
        `SELECT id, code, name, city, state FROM work_locations WHERE is_active = TRUE ORDER BY name ASC`,
      ),
    ]);

    return {
      departments: deptRes.rows.map((d) => ({
        id: Number(d.id),
        deptCode: d.dept_code,
        name: d.name,
      })),
      designations: desigRes.rows.map((d) => ({
        id: Number(d.id),
        code: d.code,
        title: d.title,
        levelRank: Number(d.level_rank),
      })),
      workLocations: locRes.rows.map((w) => ({
        id: Number(w.id),
        code: w.code,
        name: w.name,
        city: w.city,
        state: w.state,
      })),
    };
  }

  async createRequisition(
    actor: InternalActor,
    payload: {
      departmentId?: number;
      designationId: number;
      workLocationId: number;
      headcountRequested: number;
      experienceLevel?: string;
      requisitionType?: string;
      employmentType?: string;
      workMode?: string;
      priority?: string;
      minExperienceYears?: number;
      maxExperienceYears?: number | null;
      budgetMinCtc: number;
      budgetMaxCtc: number;
      targetJoiningDate: string; // YYYY-MM-DD
      justification: string;
    },
  ) {
    const departmentId =
      actor.roleCode === 'DEPT_MANAGER'
        ? actor.departmentId
        : Number(payload.departmentId ?? actor.departmentId);

    if (
      actor.roleCode === 'DEPT_MANAGER' &&
      payload.departmentId !== undefined &&
      Number(payload.departmentId) !== actor.departmentId
    ) {
      throw new ForbiddenException(
        'Department managers can only raise requisitions for their own department',
      );
    }

    const designationId = Number(payload.designationId);
    const workLocationId = Number(payload.workLocationId);
    const headcount = Number(payload.headcountRequested);
    const minExp = Number(payload.minExperienceYears ?? 0);
    const maxExp =
      payload.maxExperienceYears === undefined ||
      payload.maxExperienceYears === null
        ? null
        : Number(payload.maxExperienceYears);
    const minCtc = Number(payload.budgetMinCtc);
    const maxCtc = Number(payload.budgetMaxCtc);

    const experienceLevel = (
      payload.experienceLevel ?? 'ENTRY'
    ).trim().toUpperCase() as ExperienceLevel;
    if (!ALLOWED_EXPERIENCE_LEVELS.includes(experienceLevel)) {
      throw new BadRequestException(
        `experienceLevel must be one of: ${ALLOWED_EXPERIENCE_LEVELS.join(', ')}`,
      );
    }

    const requisitionType = (
      payload.requisitionType ?? 'NEW_POSITION'
    ).trim().toUpperCase();
    if (!ALLOWED_REQUISITION_TYPES.includes(requisitionType as any)) {
      throw new BadRequestException(
        `requisitionType must be one of: ${ALLOWED_REQUISITION_TYPES.join(', ')}`,
      );
    }

    const employmentType = (
      payload.employmentType ?? 'FULL_TIME'
    ).trim().toUpperCase();
    if (!ALLOWED_EMPLOYMENT_TYPES.includes(employmentType as any)) {
      throw new BadRequestException(
        `employmentType must be one of: ${ALLOWED_EMPLOYMENT_TYPES.join(', ')}`,
      );
    }

    const workMode = (payload.workMode ?? 'ON_SITE').trim().toUpperCase();
    if (!ALLOWED_WORK_MODES.includes(workMode as any)) {
      throw new BadRequestException(
        `workMode must be one of: ${ALLOWED_WORK_MODES.join(', ')}`,
      );
    }

    const priority = (payload.priority ?? 'MEDIUM').trim().toUpperCase();
    if (!ALLOWED_PRIORITIES.includes(priority as any)) {
      throw new BadRequestException(
        `priority must be one of: ${ALLOWED_PRIORITIES.join(', ')}`,
      );
    }

    if (!departmentId || !designationId || !workLocationId) {
      throw new BadRequestException(
        'departmentId, designationId, and workLocationId are required',
      );
    }
    if (!Number.isInteger(headcount) || headcount <= 0) {
      throw new BadRequestException(
        'headcountRequested must be a positive integer',
      );
    }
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
        'budgetMaxCtc must be greater than or equal to budgetMinCtc',
      );
    }

    const targetJoiningDate = parseStrictIsoDate(
      payload?.targetJoiningDate,
      'targetJoiningDate',
    );
    if (!payload.justification || payload.justification.trim().length < 10) {
      throw new BadRequestException(
        'justification must be at least 10 characters long',
      );
    }

    return this.db.withTransaction(async (client) => {
      const deptRes = await client.query(
        `SELECT id, is_active FROM departments WHERE id = $1`,
        [departmentId],
      );
      if (!deptRes.rows[0]?.is_active) {
        throw new BadRequestException('Invalid or inactive departmentId');
      }

      const desigRes = await client.query(
        `SELECT id, code, is_active FROM designations WHERE id = $1`,
        [designationId],
      );
      const designation = desigRes.rows[0];
      if (!designation?.is_active) {
        throw new BadRequestException('Invalid or inactive designationId');
      }

      const locRes = await client.query(
        `SELECT id, is_active FROM work_locations WHERE id = $1`,
        [workLocationId],
      );
      if (!locRes.rows[0]?.is_active) {
        throw new BadRequestException('Invalid or inactive workLocationId');
      }

      const seqRes = await client.query(
        `SELECT nextval('manpower_requisitions_id_seq') AS next_id`,
      );
      const nextId = Number(seqRes.rows[0].next_id);
      const year = new Date().getUTCFullYear();
      const desigCode = String(designation.code).trim().toUpperCase();
      const requisitionCode = `${year}-${desigCode}-${String(nextId).padStart(3, '0')}`;

      const insertRes = await client.query(
        `INSERT INTO manpower_requisitions (
           id,
           requisition_code,
           department_id,
           designation_id,
           work_location_id,
           requested_by_employee_id,
           headcount_requested,
           experience_level,
           requisition_type,
           employment_type,
           work_mode,
           priority,
           min_experience_years,
           max_experience_years,
           budget_min_ctc,
           budget_max_ctc,
           target_joining_date,
           justification,
           status
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, 'PENDING_HR_APPROVAL')
         RETURNING *`,
        [
          nextId,
          requisitionCode,
          departmentId,
          designationId,
          workLocationId,
          actor.employeeId,
          headcount,
          experienceLevel,
          requisitionType,
          employmentType,
          workMode,
          priority,
          minExp,
          maxExp,
          minCtc,
          maxCtc,
          targetJoiningDate,
          payload.justification.trim(),
        ],
      );

      return insertRes.rows[0];
    });
  }

  async listRequisitions(
    actor: InternalActor,
    filters: { status?: string; departmentId?: string; priority?: string },
  ) {
    const conditions: string[] = [];
    const params: any[] = [];

    if (actor.roleCode === 'DEPT_MANAGER') {
      params.push(actor.departmentId);
      conditions.push(`mr.department_id = $${params.length}`);
    } else if (
      filters.departmentId !== undefined &&
      filters.departmentId !== ''
    ) {
      const parsedDeptId = Number(filters.departmentId);
      if (!Number.isInteger(parsedDeptId) || parsedDeptId <= 0) {
        throw new BadRequestException('departmentId must be a positive integer');
      }
      params.push(parsedDeptId);
      conditions.push(`mr.department_id = $${params.length}`);
    }

    if (filters.status !== undefined && filters.status !== '') {
      const normalizedStatus = filters.status
        .trim()
        .toUpperCase() as RequisitionStatus;
      if (!ALLOWED_REQUISITION_STATUSES.includes(normalizedStatus)) {
        throw new BadRequestException(
          `status must be one of: ${ALLOWED_REQUISITION_STATUSES.join(', ')}`,
        );
      }
      params.push(normalizedStatus);
      conditions.push(`mr.status = $${params.length}`);
    }

    if (filters.priority !== undefined && filters.priority !== '') {
      const normalizedPriority = filters.priority.trim().toUpperCase();
      if (!ALLOWED_PRIORITIES.includes(normalizedPriority as any)) {
        throw new BadRequestException(
          `priority must be one of: ${ALLOWED_PRIORITIES.join(', ')}`,
        );
      }
      params.push(normalizedPriority);
      conditions.push(`mr.priority = $${params.length}`);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const res = await this.db.query(
      `SELECT
         mr.id,
         mr.requisition_code,
         mr.experience_level,
         mr.requisition_type,
         mr.employment_type,
         mr.work_mode,
         mr.priority,
         mr.department_id,
         d.name AS department_name,
         mr.designation_id,
         des.code AS designation_code,
         des.title AS designation_title,
         mr.work_location_id,
         wl.name AS work_location_name,
         mr.requested_by_employee_id,
         req_emp.full_name AS requested_by_name,
         mr.headcount_requested,
         mr.min_experience_years,
         mr.max_experience_years,
         mr.budget_min_ctc,
         mr.budget_max_ctc,
         mr.target_joining_date,
         mr.justification,
         mr.status,
         mr.reviewed_by_employee_id,
         rev_emp.full_name AS reviewed_by_name,
         mr.reviewed_at,
         mr.hr_review_notes,
         mr.approved_by_employee_id,
         app_emp.full_name AS approved_by_name,
         mr.approved_at,
         mr.decision_reason,
         mr.created_at,
         mr.updated_at
       FROM manpower_requisitions mr
       JOIN departments d ON d.id = mr.department_id
       JOIN designations des ON des.id = mr.designation_id
       JOIN work_locations wl ON wl.id = mr.work_location_id
       JOIN employees req_emp ON req_emp.id = mr.requested_by_employee_id
       LEFT JOIN employees rev_emp ON rev_emp.id = mr.reviewed_by_employee_id
       LEFT JOIN employees app_emp ON app_emp.id = mr.approved_by_employee_id
       ${whereClause}
       ORDER BY mr.created_at DESC`,
      params,
    );

    return res.rows;
  }

  // Stage 1: HR reviews details, headcount, and salary band -> PENDING_ADMIN_APPROVAL (or DECLINED)
  async hrReviewRequisition(
    actor: InternalActor,
    requisitionId: number,
    payload: {
      decision: 'FORWARD_TO_ADMIN' | 'DECLINED';
      hrReviewNotes?: string;
      decisionReason?: string;
      budgetMinCtc?: number;
      budgetMaxCtc?: number;
    },
  ) {
    if (!Number.isInteger(requisitionId) || requisitionId <= 0) {
      throw new BadRequestException('Invalid requisition id');
    }

    const decision = payload?.decision?.trim().toUpperCase();
    if (decision !== 'FORWARD_TO_ADMIN' && decision !== 'DECLINED') {
      throw new BadRequestException(
        'decision must be FORWARD_TO_ADMIN or DECLINED',
      );
    }

    const reason = payload?.decisionReason?.trim() || null;
    if (decision === 'DECLINED' && (!reason || reason.length < 5)) {
      throw new BadRequestException(
        'decisionReason (min 5 characters) is required when declining a requisition',
      );
    }

    return this.db.withTransaction(async (client) => {
      const lockRes = await client.query(
        `SELECT id, requisition_code, requested_by_employee_id, status, budget_min_ctc, budget_max_ctc
         FROM manpower_requisitions
         WHERE id = $1
         FOR UPDATE`,
        [requisitionId],
      );

      const existing = lockRes.rows[0];
      if (!existing) {
        throw new NotFoundException(`Requisition #${requisitionId} not found`);
      }

      if (existing.status !== 'PENDING_HR_APPROVAL') {
        throw new ConflictException(
          `Requisition ${existing.requisition_code} cannot be HR-reviewed in status ${existing.status}`,
        );
      }

      if (Number(existing.requested_by_employee_id) === actor.employeeId) {
        throw new ForbiddenException(
          'You cannot review a requisition that you raised yourself',
        );
      }

      const updatedMinCtc =
        payload.budgetMinCtc !== undefined
          ? Number(payload.budgetMinCtc)
          : Number(existing.budget_min_ctc);
      const updatedMaxCtc =
        payload.budgetMaxCtc !== undefined
          ? Number(payload.budgetMaxCtc)
          : Number(existing.budget_max_ctc);

      if (
        Number.isNaN(updatedMinCtc) ||
        Number.isNaN(updatedMaxCtc) ||
        updatedMinCtc < 0 ||
        updatedMaxCtc < updatedMinCtc
      ) {
        throw new BadRequestException(
          'budgetMaxCtc must be greater than or equal to budgetMinCtc',
        );
      }

      const nextStatus: RequisitionStatus =
        decision === 'FORWARD_TO_ADMIN'
          ? 'PENDING_ADMIN_APPROVAL'
          : 'DECLINED';

      const updateRes = await client.query(
        `UPDATE manpower_requisitions
         SET status = $1,
             reviewed_by_employee_id = $2,
             reviewed_at = NOW(),
             hr_review_notes = $3,
             decision_reason = $4,
             budget_min_ctc = $5,
             budget_max_ctc = $6,
             updated_at = NOW()
         WHERE id = $7
         RETURNING *`,
        [
          nextStatus,
          actor.employeeId,
          payload?.hrReviewNotes?.trim() || null,
          reason,
          updatedMinCtc,
          updatedMaxCtc,
          requisitionId,
        ],
      );

      return updateRes.rows[0];
    });
  }

  // Stage 2: Admin final budget & headcount sign-off -> APPROVED (or DECLINED)
  async adminDecision(
    actor: InternalActor,
    requisitionId: number,
    payload: {
      decision: 'APPROVED' | 'DECLINED';
      decisionReason?: string;
    },
  ) {
    if (!Number.isInteger(requisitionId) || requisitionId <= 0) {
      throw new BadRequestException('Invalid requisition id');
    }

    const decision = payload?.decision?.trim().toUpperCase() as
      | 'APPROVED'
      | 'DECLINED';
    if (decision !== 'APPROVED' && decision !== 'DECLINED') {
      throw new BadRequestException('decision must be APPROVED or DECLINED');
    }

    const reason = payload?.decisionReason?.trim() || null;
    if (decision === 'DECLINED' && (!reason || reason.length < 5)) {
      throw new BadRequestException(
        'decisionReason (min 5 characters) is required when declining a requisition',
      );
    }

    return this.db.withTransaction(async (client) => {
      const lockRes = await client.query(
        `SELECT id, requisition_code, requested_by_employee_id, status
         FROM manpower_requisitions
         WHERE id = $1
         FOR UPDATE`,
        [requisitionId],
      );

      const existing = lockRes.rows[0];
      if (!existing) {
        throw new NotFoundException(`Requisition #${requisitionId} not found`);
      }

      if (existing.status !== 'PENDING_ADMIN_APPROVAL') {
        throw new ConflictException(
          `Requisition ${existing.requisition_code} requires HR review before Admin approval (current status: ${existing.status})`,
        );
      }

      if (Number(existing.requested_by_employee_id) === actor.employeeId) {
        throw new ForbiddenException(
          'You cannot approve a requisition that you raised yourself',
        );
      }

      const updateRes = await client.query(
        `UPDATE manpower_requisitions
         SET status = $1,
             approved_by_employee_id = $2,
             approved_at = NOW(),
             decision_reason = COALESCE($3, decision_reason),
             updated_at = NOW()
         WHERE id = $4
         RETURNING *`,
        [decision, actor.employeeId, reason, requisitionId],
      );

      return updateRes.rows[0];
    });
  }
}