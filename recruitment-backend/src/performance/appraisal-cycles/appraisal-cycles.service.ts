import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PoolClient } from 'pg';
import {
  ALLOWED_CYCLE_STATUSES,
  ALLOWED_MISSING_KRA_FALLBACKS,
  AppraisalCycleStatus,
  EmployeeAppraisalStatus,
  MissingKraFallback,
} from '../../common/performance.constants';
import { parseStrictIsoDate } from '../../common/recruitment.constants';
import { DatabaseService } from '../../database/database.service';
import { AppraisalTemplatesService } from '../appraisal-templates/appraisal-templates.service';
import { PerformanceActor } from '../performance.permissions';
import {
  CreateAppraisalCyclePayload,
  LaunchCyclePayload,
  UpdateAppraisalCyclePayload,
} from '../performance.types';
import {
  assertPositiveInt,
  formatKraProgressSummary,
  toIsoDateOnly,
} from '../performance.utils';

@Injectable()
export class AppraisalCyclesService {
  constructor(
    private readonly db: DatabaseService,
    private readonly appraisalTemplatesService: AppraisalTemplatesService,
  ) {}

  private async fetchCycles(whereClause: string, params: any[], client?: PoolClient) {
    const res = await this.db.query(
      `SELECT
         ac.*,
         atpl.name AS appraisal_template_name,
         atpl.kra_weightage,
         atpl.competency_weightage,
         rs.max_value AS rating_scale_max,
         COUNT(ea.id)::int AS appraisal_count,
         COUNT(ea.id) FILTER (WHERE ea.status = 'PENDING_SELF')::int AS pending_self_count,
         COUNT(ea.id) FILTER (WHERE ea.status = 'SELF_SUBMITTED')::int AS self_submitted_count,
         COUNT(ea.id) FILTER (WHERE ea.status = 'MANAGER_REVIEWED')::int AS manager_reviewed_count,
         COUNT(ea.id) FILTER (WHERE ea.status = 'HR_APPROVED')::int AS hr_approved_count,
         COUNT(ea.id) FILTER (WHERE ea.status = 'COMPLETED')::int AS completed_count
       FROM appraisal_cycles ac
       JOIN appraisal_templates atpl ON atpl.id = ac.appraisal_template_id
       JOIN rating_scales rs ON rs.id = atpl.rating_scale_id
       LEFT JOIN employee_appraisals ea ON ea.cycle_id = ac.id
       ${whereClause}
       GROUP BY ac.id, atpl.name, atpl.kra_weightage, atpl.competency_weightage, rs.max_value
       ORDER BY ac.created_at DESC, ac.id DESC`,
      params,
      client,
    );

    return res.rows.map((r) => ({
      id: Number(r.id),
      cycleCode: r.cycle_code,
      cycleName: r.cycle_name,
      appraisalTemplateId: Number(r.appraisal_template_id),
      appraisalTemplateName: r.appraisal_template_name,
      kraWeightage: Number(r.kra_weightage),
      competencyWeightage: Number(r.competency_weightage),
      ratingScaleMax: Number(r.rating_scale_max),
      kraPeriodStart: r.kra_period_start,
      kraPeriodEnd: r.kra_period_end,
      selfReviewDeadline: r.self_review_deadline,
      managerReviewDeadline: r.manager_review_deadline,
      hrCalibrationDeadline: r.hr_calibration_deadline,
      missingKraFallback: r.missing_kra_fallback,
      status: r.status,
      appraisalCount: Number(r.appraisal_count ?? 0),
      pendingSelfCount: Number(r.pending_self_count ?? 0),
      selfSubmittedCount: Number(r.self_submitted_count ?? 0),
      managerReviewedCount: Number(r.manager_reviewed_count ?? 0),
      hrApprovedCount: Number(r.hr_approved_count ?? 0),
      completedCount: Number(r.completed_count ?? 0),
      launchedAt: r.launched_at,
      closedAt: r.closed_at,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  async listCycles(filters: { status?: string }) {
    const conditions: string[] = [];
    const params: any[] = [];
    if (filters.status) {
      const s = filters.status.trim().toUpperCase() as AppraisalCycleStatus;
      if (!ALLOWED_CYCLE_STATUSES.includes(s)) {
        throw new BadRequestException(
          `status must be one of: ${ALLOWED_CYCLE_STATUSES.join(', ')}`,
        );
      }
      params.push(s);
      conditions.push(`ac.status = $${params.length}`);
    }
    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    return this.fetchCycles(whereClause, params);
  }

  async getCycleById(id: number) {
    const cycleId = assertPositiveInt(id, 'cycleId');
    const rows = await this.fetchCycles(`WHERE ac.id = $1`, [cycleId]);
    if (!rows[0]) {
      throw new NotFoundException(`Appraisal cycle #${cycleId} not found`);
    }

    const appraisalsRes = await this.db.query(
      `SELECT
         ea.id,
         ea.appraisal_code,
         ea.employee_id,
         emp.employee_code,
         TRIM(emp.full_name) AS employee_name,
         dept.name AS department_name,
         TRIM(rev.full_name) AS reviewer_name,
         ea.kra_assignment_id,
         ea.status,
         ea.final_score,
         ea.final_rating_band
       FROM employee_appraisals ea
       JOIN employees emp ON emp.id = ea.employee_id
       LEFT JOIN departments dept ON dept.id = emp.department_id
       LEFT JOIN employees rev ON rev.id = ea.reviewer_id
       WHERE ea.cycle_id = $1
       ORDER BY ea.id ASC`,
      [cycleId],
    );

    return {
      ...rows[0],
      appraisals: appraisalsRes.rows.map((a) => ({
        id: Number(a.id),
        appraisalCode: a.appraisal_code,
        employeeId: Number(a.employee_id),
        employeeCode: a.employee_code,
        employeeName: a.employee_name,
        departmentName: a.department_name ?? null,
        reviewerName: a.reviewer_name ?? null,
        hasKraAssignment: a.kra_assignment_id !== null,
        status: a.status,
        finalScore: a.final_score !== null ? Number(a.final_score) : null,
        finalRatingBand: a.final_rating_band ?? null,
      })),
    };
  }

  async updateCycle(id: number, payload: UpdateAppraisalCyclePayload) {
    const cycleId = assertPositiveInt(id, 'cycleId');

    return this.db.withTransaction(async (client) => {
      const lockRes = await client.query(
        `SELECT * FROM appraisal_cycles WHERE id = $1 FOR UPDATE`,
        [cycleId],
      );
      const existing = lockRes.rows[0];
      if (!existing) {
        throw new NotFoundException(`Appraisal cycle #${cycleId} not found`);
      }

      if (existing.status === 'CLOSED' || existing.status === 'CANCELLED') {
        throw new ConflictException(
          `Cycle ${existing.cycle_code} cannot be edited in status ${existing.status}.`,
        );
      }

      const nextCycleName =
        payload?.cycleName !== undefined
          ? String(payload.cycleName).trim()
          : String(existing.cycle_name).trim();
      if (nextCycleName.length < 3 || nextCycleName.length > 100) {
        throw new BadRequestException(
          'cycleName must be between 3 and 100 characters.',
        );
      }

      const dupRes = await client.query(
        `SELECT id FROM appraisal_cycles
         WHERE LOWER(TRIM(cycle_name)) = LOWER(TRIM($1)) AND id <> $2`,
        [nextCycleName, cycleId],
      );
      if (dupRes.rows[0]) {
        throw new ConflictException(
          `Appraisal cycle "${nextCycleName}" already exists.`,
        );
      }

      const selfReviewDeadline = parseStrictIsoDate(
        payload?.selfReviewDeadline ?? toIsoDateOnly(existing.self_review_deadline),
        'selfReviewDeadline',
      );
      const managerReviewDeadline = parseStrictIsoDate(
        payload?.managerReviewDeadline ??
          toIsoDateOnly(existing.manager_review_deadline),
        'managerReviewDeadline',
      );
      const hrCalibrationDeadline = parseStrictIsoDate(
        payload?.hrCalibrationDeadline ??
          toIsoDateOnly(existing.hr_calibration_deadline),
        'hrCalibrationDeadline',
      );

      const isDraft = existing.status === 'DRAFT';
      const existingTemplateId = Number(existing.appraisal_template_id);
      const existingPeriodStart = toIsoDateOnly(existing.kra_period_start);
      const existingPeriodEnd = toIsoDateOnly(existing.kra_period_end);
      const existingFallback = String(
        existing.missing_kra_fallback || 'COMPETENCY_ONLY',
      ) as MissingKraFallback;

      let appraisalTemplateId = existingTemplateId;
      let kraPeriodStart = existingPeriodStart;
      let kraPeriodEnd = existingPeriodEnd;
      let missingKraFallback = existingFallback;

      if (isDraft) {
        if (payload?.appraisalTemplateId !== undefined) {
          appraisalTemplateId = assertPositiveInt(
            payload.appraisalTemplateId,
            'appraisalTemplateId',
          );
          const tplRes = await client.query(
            `SELECT id FROM appraisal_templates WHERE id = $1`,
            [appraisalTemplateId],
          );
          if (!tplRes.rows[0]) {
            throw new NotFoundException(
              `Appraisal template #${appraisalTemplateId} not found`,
            );
          }
        }
        kraPeriodStart = parseStrictIsoDate(
          payload?.kraPeriodStart ?? existingPeriodStart,
          'kraPeriodStart',
        );
        kraPeriodEnd = parseStrictIsoDate(
          payload?.kraPeriodEnd ?? existingPeriodEnd,
          'kraPeriodEnd',
        );
        if (kraPeriodEnd < kraPeriodStart) {
          throw new BadRequestException(
            'kraPeriodEnd must be on or after kraPeriodStart.',
          );
        }
        if (payload?.missingKraFallback !== undefined) {
          missingKraFallback = String(payload.missingKraFallback)
            .trim()
            .toUpperCase() as MissingKraFallback;
          if (!ALLOWED_MISSING_KRA_FALLBACKS.includes(missingKraFallback)) {
            throw new BadRequestException(
              `missingKraFallback must be one of: ${ALLOWED_MISSING_KRA_FALLBACKS.join(', ')}`,
            );
          }
        }
      } else {
        const changedTemplate =
          payload?.appraisalTemplateId !== undefined &&
          Number(payload.appraisalTemplateId) !== existingTemplateId;
        const changedStart =
          payload?.kraPeriodStart !== undefined &&
          toIsoDateOnly(payload.kraPeriodStart) !== existingPeriodStart;
        const changedEnd =
          payload?.kraPeriodEnd !== undefined &&
          toIsoDateOnly(payload.kraPeriodEnd) !== existingPeriodEnd;
        const changedFallback =
          payload?.missingKraFallback !== undefined &&
          String(payload.missingKraFallback).trim().toUpperCase() !==
            existingFallback;

        if (changedTemplate || changedStart || changedEnd || changedFallback) {
          throw new BadRequestException(
            'Template, KRA period window, and missing KRA rule cannot be changed after launch. Only cycle name and deadlines can be edited.',
          );
        }
      }

      await client.query(
        `UPDATE appraisal_cycles
         SET cycle_name = $1,
             appraisal_template_id = $2,
             kra_period_start = $3,
             kra_period_end = $4,
             self_review_deadline = $5,
             manager_review_deadline = $6,
             hr_calibration_deadline = $7,
             missing_kra_fallback = $8,
             updated_at = NOW()
         WHERE id = $9`,
        [
          nextCycleName,
          appraisalTemplateId,
          kraPeriodStart,
          kraPeriodEnd,
          selfReviewDeadline,
          managerReviewDeadline,
          hrCalibrationDeadline,
          missingKraFallback,
          cycleId,
        ],
      );

      const updatedRows = await this.fetchCycles(`WHERE ac.id = $1`, [cycleId], client);
      return updatedRows[0];
    });
  }

  async createCycle(
    actor: PerformanceActor,
    payload: CreateAppraisalCyclePayload,
  ) {
    const cycleName = String(payload?.cycleName ?? '').trim();
    if (cycleName.length < 3 || cycleName.length > 100) {
      throw new BadRequestException(
        'cycleName must be between 3 and 100 characters.',
      );
    }

    const appraisalTemplateId = assertPositiveInt(
      payload?.appraisalTemplateId,
      'appraisalTemplateId',
    );
    const kraPeriodStart = parseStrictIsoDate(
      payload?.kraPeriodStart,
      'kraPeriodStart',
    );
    const kraPeriodEnd = parseStrictIsoDate(
      payload?.kraPeriodEnd,
      'kraPeriodEnd',
    );
    const selfReviewDeadline = parseStrictIsoDate(
      payload?.selfReviewDeadline,
      'selfReviewDeadline',
    );
    const managerReviewDeadline = parseStrictIsoDate(
      payload?.managerReviewDeadline,
      'managerReviewDeadline',
    );
    const hrCalibrationDeadline = parseStrictIsoDate(
      payload?.hrCalibrationDeadline,
      'hrCalibrationDeadline',
    );

    if (kraPeriodEnd < kraPeriodStart) {
      throw new BadRequestException(
        'kraPeriodEnd must be on or after kraPeriodStart.',
      );
    }

    const missingKraFallback = (
      payload?.missingKraFallback ?? 'COMPETENCY_ONLY'
    )
      .trim()
      .toUpperCase() as MissingKraFallback;
    if (!ALLOWED_MISSING_KRA_FALLBACKS.includes(missingKraFallback)) {
      throw new BadRequestException(
        `missingKraFallback must be one of: ${ALLOWED_MISSING_KRA_FALLBACKS.join(', ')}`,
      );
    }

    const createdCycleId = await this.db.withTransaction(async (client) => {
      const dupRes = await client.query(
        `SELECT id FROM appraisal_cycles WHERE LOWER(TRIM(cycle_name)) = LOWER(TRIM($1))`,
        [cycleName],
      );
      if (dupRes.rows[0]) {
        throw new ConflictException(
          `Appraisal cycle "${cycleName}" already exists.`,
        );
      }

      const tplRes = await client.query(
        `SELECT id, is_active FROM appraisal_templates WHERE id = $1`,
        [appraisalTemplateId],
      );
      if (!tplRes.rows[0]) {
        throw new NotFoundException(
          `Appraisal template #${appraisalTemplateId} not found`,
        );
      }

      const seqRes = await client.query(
        `SELECT nextval('appraisal_cycles_id_seq') AS next_id`,
      );
      const nextId = Number(seqRes.rows[0].next_id);
      const year = new Date().getUTCFullYear();
      const cycleCode = `CYC-${year}-${String(nextId).padStart(3, '0')}`;

      await client.query(
        `INSERT INTO appraisal_cycles (
           id, cycle_code, cycle_name, appraisal_template_id,
           kra_period_start, kra_period_end,
           self_review_deadline, manager_review_deadline, hr_calibration_deadline,
           missing_kra_fallback, status, created_by_employee_id
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'DRAFT', $11)`,
        [
          nextId,
          cycleCode,
          cycleName,
          appraisalTemplateId,
          kraPeriodStart,
          kraPeriodEnd,
          selfReviewDeadline,
          managerReviewDeadline,
          hrCalibrationDeadline,
          missingKraFallback,
          actor.employeeId,
        ],
      );

      return nextId;
    });

    if (payload?.launchNow) {
      return this.launchCycle(createdCycleId, {
        employeeIds: payload.employeeIds,
        applyToAll: !payload.employeeIds?.length,
      });
    }

    const rows = await this.fetchCycles(`WHERE ac.id = $1`, [createdCycleId]);
    return rows[0];
  }

  async launchCycle(id: number, payload: LaunchCyclePayload) {
    const cycleId = assertPositiveInt(id, 'cycleId');

    return this.db.withTransaction(async (client) => {
      const cycleLock = await client.query(
        `SELECT * FROM appraisal_cycles WHERE id = $1 FOR UPDATE`,
        [cycleId],
      );
      const cycle = cycleLock.rows[0];
      if (!cycle) {
        throw new NotFoundException(`Appraisal cycle #${cycleId} not found`);
      }
      if (cycle.status === 'CLOSED' || cycle.status === 'CANCELLED') {
        throw new ConflictException(
          `Cycle ${cycle.cycle_code} cannot be launched in status ${cycle.status}`,
        );
      }

      const tplRows = await this.appraisalTemplatesService.fetchAppraisalTemplates(
        `WHERE atpl.id = $1`,
        [cycle.appraisal_template_id],
        client,
      );
      const template = tplRows[0];
      if (!template) {
        throw new NotFoundException('Linked appraisal template not found');
      }

      let targetEmployeesRes;
      if (Array.isArray(payload?.employeeIds) && payload.employeeIds.length > 0) {
        const empIds = [
          ...new Set(
            payload.employeeIds.map((eId) =>
              assertPositiveInt(eId, 'employeeId'),
            ),
          ),
        ];
        targetEmployeesRes = await client.query(
          `SELECT id, full_name, employee_code, reporting_manager_id, is_active, status
           FROM employees
           WHERE id = ANY($1::bigint[])`,
          [empIds],
        );
      } else {
        targetEmployeesRes = await client.query(
          `SELECT id, full_name, employee_code, reporting_manager_id, is_active, status
           FROM employees
           WHERE is_active = TRUE AND status <> 'INACTIVE'
           ORDER BY id ASC`,
        );
      }

      const employees = targetEmployeesRes.rows.filter(
        (e) => e.is_active && e.status !== 'INACTIVE',
      );
      if (employees.length === 0) {
        throw new BadRequestException('No active target employees selected.');
      }

      // Skip employees who already have an appraisal generated in this cycle
      const existingAppRes = await client.query(
        `SELECT employee_id FROM employee_appraisals WHERE cycle_id = $1`,
        [cycleId],
      );
      const alreadyGenerated = new Set<number>(
        existingAppRes.rows.map((r) => Number(r.employee_id)),
      );

      const newEmployees = employees.filter(
        (e) => !alreadyGenerated.has(Number(e.id)),
      );
      if (newEmployees.length === 0) {
        throw new ConflictException(
          'All selected employees already have appraisal forms in this cycle.',
        );
      }

      // Match active KRA assignment per employee overlapping the cycle KRA period window
      const matchedAssignments = new Map<number, { assignment: any; tasks: any[] }>();
      const missingKraEmployees: string[] = [];

      for (const emp of newEmployees) {
        const empId = Number(emp.id);
        const kaRes = await client.query(
          `SELECT *
           FROM kra_assignments
           WHERE employee_id = $1
             AND status <> 'CANCELLED'
             AND period_start <= $2::date
             AND period_end >= $3::date
           ORDER BY updated_at DESC, id DESC
           LIMIT 1`,
          [empId, cycle.kra_period_end, cycle.kra_period_start],
        );
        const ka = kaRes.rows[0];
        if (!ka) {
          missingKraEmployees.push(`${emp.full_name.trim()} (${emp.employee_code})`);
          continue;
        }
        const tasksRes = await client.query(
          `SELECT *
           FROM kra_assignment_tasks
           WHERE assignment_id = $1
           ORDER BY sort_order ASC, id ASC`,
          [ka.id],
        );
        matchedAssignments.set(empId, { assignment: ka, tasks: tasksRes.rows });
      }

      if (
        cycle.missing_kra_fallback === 'BLOCK_IF_MISSING' &&
        missingKraEmployees.length > 0
      ) {
        throw new ConflictException(
          `Cannot launch cycle because the following employees have no KRA assignment in ${cycle.kra_period_start}..${cycle.kra_period_end}: ${missingKraEmployees.join(', ')}`,
        );
      }

      const initialStatus: EmployeeAppraisalStatus = template.includeSelfReview
        ? 'PENDING_SELF'
        : template.includeManagerReview
          ? 'SELF_SUBMITTED'
          : template.includeHrReview
            ? 'MANAGER_REVIEWED'
            : 'HR_APPROVED';
      const year = new Date().getUTCFullYear();
      let createdCount = 0;

      for (const emp of newEmployees) {
        const empId = Number(emp.id);
        const matched = matchedAssignments.get(empId);
        const hasKras = Boolean(matched && matched.tasks.length > 0);

        const effectiveKraWeight = hasKras ? template.kraWeightage : 0;
        const effectiveCompWeight = hasKras ? template.competencyWeightage : 100;

        const seqRes = await client.query(
          `SELECT nextval('employee_appraisals_id_seq') AS next_id`,
        );
        const nextId = Number(seqRes.rows[0].next_id);
        const appraisalCode = `APR-${year}-${String(nextId).padStart(4, '0')}`;

        const ksaReviewerId = matched?.assignment?.reviewer_employee_id
          ? Number(matched.assignment.reviewer_employee_id)
          : null;
        const empMgrId = emp.reporting_manager_id
          ? Number(emp.reporting_manager_id)
          : null;
        const resolvedReviewerId =
          ksaReviewerId && ksaReviewerId !== empId
            ? ksaReviewerId
            : empMgrId && empMgrId !== empId
              ? empMgrId
              : null;

        await client.query(
          `INSERT INTO employee_appraisals (
             id, appraisal_code, cycle_id, employee_id, reviewer_id,
             appraisal_template_id, kra_assignment_id, rating_scale_max,
             kra_weightage_snapshot, competency_weightage_snapshot, status
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [
            nextId,
            appraisalCode,
            cycleId,
            empId,
            resolvedReviewerId,
            template.id,
            matched?.assignment?.id ?? null,
            template.ratingScale.maxValue,
            effectiveKraWeight,
            effectiveCompWeight,
            initialStatus,
          ],
        );

        // Snapshot dynamic KRA tasks
        if (matched && matched.tasks.length > 0) {
          for (let i = 0; i < matched.tasks.length; i += 1) {
            const task = matched.tasks[i];
            await client.query(
              `INSERT INTO appraisal_rating_items (
                 appraisal_id, item_type, source_kra_task_id, item_title,
                 description, kpi_metric, target_value, weightage, sort_order,
                 actual_achievement
               )
               VALUES ($1, 'KRA', $2, $3, $4, $5, $6, $7, $8, $9)`,
              [
                nextId,
                task.id,
                task.title,
                task.description ?? '',
                task.kpi_metric ?? null,
                task.target_value ?? null,
                Number(task.weightage),
                i + 1,
                formatKraProgressSummary(
                  task.status,
                  task.progress_percent,
                  task.self_comments,
                ),
              ],
            );
          }
        }

        // Snapshot static competencies
        for (let i = 0; i < template.competencies.length; i += 1) {
          const comp = template.competencies[i];
          await client.query(
            `INSERT INTO appraisal_rating_items (
               appraisal_id, item_type, source_competency_id, item_title,
               description, weightage, sort_order
             )
             VALUES ($1, 'COMPETENCY', $2, $3, $4, $5, $6)`,
            [
              nextId,
              comp.id,
              comp.competencyName,
              comp.description ?? '',
              comp.weightage,
              i + 1,
            ],
          );
        }

        createdCount += 1;
      }

      await client.query(
        `UPDATE appraisal_cycles
         SET status = 'ACTIVE',
             launched_at = COALESCE(launched_at, NOW()),
             updated_at = NOW()
         WHERE id = $1`,
        [cycleId],
      );

      const updatedCycleRows = await this.fetchCycles(
        `WHERE ac.id = $1`,
        [cycleId],
        client,
      );

      return {
        cycle: updatedCycleRows[0],
        createdAppraisals: createdCount,
        competencyFallbackEmployees: missingKraEmployees,
      };
    });
  }

  async closeCycle(id: number) {
    const cycleId = assertPositiveInt(id, 'cycleId');
    return this.db.withTransaction(async (client) => {
      const lockRes = await client.query(
        `SELECT id, status FROM appraisal_cycles WHERE id = $1 FOR UPDATE`,
        [cycleId],
      );
      if (!lockRes.rows[0]) {
        throw new NotFoundException(`Appraisal cycle #${cycleId} not found`);
      }
      await client.query(
        `UPDATE appraisal_cycles
         SET status = 'CLOSED', closed_at = COALESCE(closed_at, NOW()), updated_at = NOW()
         WHERE id = $1`,
        [cycleId],
      );
      const rows = await this.fetchCycles(`WHERE ac.id = $1`, [cycleId], client);
      return rows[0];
    });
  }
}
