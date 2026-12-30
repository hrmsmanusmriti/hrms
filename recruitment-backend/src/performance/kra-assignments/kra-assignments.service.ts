import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PoolClient } from 'pg';
import {
  ALLOWED_ASSIGNMENT_STATUSES,
  ALLOWED_TASK_STATUSES,
  AssignmentStatus,
  TARGET_WEIGHTAGE,
  TaskStatus,
  roundWeightage,
} from '../../common/performance.constants';
import { parseStrictIsoDate } from '../../common/recruitment.constants';
import { DatabaseService } from '../../database/database.service';
import {
  PerformanceActor,
  assertAssignmentStatusChangeAllowed,
  assertTaskPayloadAllowed,
  getKraAssignmentPermissions,
} from '../performance.permissions';
import {
  CreateAssignmentPayload,
  UpdateAssignmentPayload,
  UpdateAssignmentStatusPayload,
  UpdateAssignmentTargetsPayload,
  UpdateTaskProgressPayload,
} from '../performance.types';
import { assertPositiveInt, toIsoDateOnly } from '../performance.utils';

@Injectable()
export class KraAssignmentsService {
  constructor(private readonly db: DatabaseService) {}

  private mapAssignmentRows(
    assignmentRows: any[],
    taskRows: any[],
    actor?: PerformanceActor,
    auditRows: any[] = [],
  ) {
    const auditByAssignmentId = new Map<number, any[]>();
    for (const a of auditRows) {
      const aId = Number(a.assignment_id);
      const bucket = auditByAssignmentId.get(aId) ?? [];
      bucket.push({
        id: Number(a.id),
        taskId: a.task_id ? Number(a.task_id) : null,
        taskTitle: a.task_title_snapshot,
        previousKpiMetric: a.previous_kpi_metric ?? '',
        newKpiMetric: a.new_kpi_metric ?? '',
        previousTargetValue: a.previous_target_value ?? '',
        newTargetValue: a.new_target_value ?? '',
        changeReason: a.change_reason ?? '',
        changedByEmployeeId: Number(a.changed_by_employee_id),
        changedByName: a.changed_by_name ?? null,
        changedByCode: a.changed_by_code ?? null,
        assignmentStatusSnapshot: a.assignment_status_snapshot,
        createdAt: a.created_at,
      });
      auditByAssignmentId.set(aId, bucket);
    }

    const tasksByAssignmentId = new Map<number, any[]>();
    for (const task of taskRows) {
      const aId = Number(task.assignment_id);
      const bucket = tasksByAssignmentId.get(aId) ?? [];
      bucket.push({
        id: Number(task.id),
        sourceKraItemId: task.source_kra_item_id
          ? Number(task.source_kra_item_id)
          : null,
        title: task.title,
        description: task.description ?? '',
        kpiMetric: task.kpi_metric ?? '',
        targetValue: task.target_value ?? '',
        weightage: Number(task.weightage),
        sortOrder: Number(task.sort_order),
        status: task.status,
        progressPercent: Number(task.progress_percent),
        selfRating:
          task.self_rating !== null ? Number(task.self_rating) : null,
        selfComments: task.self_comments ?? null,
        managerRating:
          task.manager_rating !== null ? Number(task.manager_rating) : null,
        managerComments: task.manager_comments ?? null,
        completedAt: task.completed_at,
        updatedAt: task.updated_at,
      });
      tasksByAssignmentId.set(aId, bucket);
    }

    return assignmentRows.map((row) => {
      const id = Number(row.id);
      const tasks = tasksByAssignmentId.get(id) ?? [];
      const completedTasks = tasks.filter((t) => t.status === 'COMPLETED').length;

      return {
        id,
        assignmentCode: row.assignment_code,
        templateId: row.template_id ? Number(row.template_id) : null,
        templateName: row.template_name_snapshot,
        department: row.department_snapshot,
        employeeId: Number(row.employee_id),
        employeeCode: row.employee_code,
        employeeName: row.employee_name,
        employeeEmail: row.employee_email,
        employeeRoleCode: row.employee_role_code,
        employeeDepartmentId: row.employee_department_id
          ? Number(row.employee_department_id)
          : null,
        employeeDepartmentName: row.employee_department_name ?? null,
        employeeDesignationTitle: row.employee_designation_title ?? null,
        reviewerEmployeeId: row.reviewer_employee_id
          ? Number(row.reviewer_employee_id)
          : null,
        reviewerName: row.reviewer_name ?? null,
        assignedByEmployeeId: Number(row.assigned_by_employee_id),
        assignedByName: row.assigned_by_name ?? null,
        reviewCycle: row.review_cycle,
        periodStart: row.period_start,
        periodEnd: row.period_end,
        dueDate: row.due_date,
        status: row.effective_status || row.status,
        overallProgress: Number(row.overall_progress),
        weightedScore:
          row.weighted_score !== null ? Number(row.weighted_score) : null,
        totalTasks: tasks.length,
        completedTasks,
        hrRemarks: row.hr_remarks ?? null,
        managerRemarks: row.manager_remarks ?? null,
        employeeRemarks: row.employee_remarks ?? null,
        acknowledgedAt: row.acknowledged_at,
        lockedAt: row.locked_at,
        submittedAt: row.submitted_at,
        reviewedAt: row.reviewed_at,
        completedAt: row.completed_at,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        permissions: actor
          ? getKraAssignmentPermissions(actor, {
              ...row,
              status: row.effective_status || row.status,
            })
          : undefined,
        tasks,
        targetAuditTrail: auditByAssignmentId.get(id) ?? [],
      };
    });
  }

  private async syncEffectiveAssignmentStatus(
    client: PoolClient,
    assignment: any,
  ): Promise<void> {
    if (!assignment || assignment.status === 'COMPLETED' || assignment.status === 'CANCELLED') {
      return;
    }

    const appRes = await client.query(
      `SELECT status
       FROM employee_appraisals
       WHERE kra_assignment_id = $1
         AND status IN ('SELF_SUBMITTED', 'MANAGER_REVIEWED', 'HR_APPROVED', 'COMPLETED')`,
      [assignment.id],
    );
    if (appRes.rows.length === 0) return;

    const hasCompleted = appRes.rows.some((r) => r.status === 'COMPLETED');
    if (hasCompleted) {
      await client.query(
        `UPDATE kra_assignments
         SET status = 'COMPLETED',
             locked_at = COALESCE(locked_at, NOW()),
             completed_at = COALESCE(completed_at, NOW()),
             updated_at = NOW()
         WHERE id = $1`,
        [assignment.id],
      );
      assignment.status = 'COMPLETED';
      return;
    }

    if (assignment.status !== 'LOCKED') {
      await client.query(
        `UPDATE kra_assignments
         SET status = 'LOCKED',
             locked_at = COALESCE(locked_at, NOW()),
             updated_at = NOW()
         WHERE id = $1`,
        [assignment.id],
      );
      assignment.status = 'LOCKED';
    }
  }

  private async fetchAssignmentRows(
    whereClause: string,
    params: any[],
    client?: PoolClient,
    actor?: PerformanceActor,
  ) {
    const res = await this.db.query(
      `SELECT
         ka.*,
         CASE
           WHEN ka.status IN ('COMPLETED', 'CANCELLED') THEN ka.status
           WHEN EXISTS (
             SELECT 1 FROM employee_appraisals ea
             WHERE ea.kra_assignment_id = ka.id AND ea.status = 'COMPLETED'
           ) THEN 'COMPLETED'
           WHEN ka.status = 'LOCKED' THEN 'LOCKED'
           WHEN EXISTS (
             SELECT 1 FROM employee_appraisals ea
             WHERE ea.kra_assignment_id = ka.id
               AND ea.status IN ('SELF_SUBMITTED', 'MANAGER_REVIEWED', 'HR_APPROVED')
           ) THEN 'LOCKED'
           ELSE ka.status
         END AS effective_status,
         emp.employee_code,
         emp.full_name AS employee_name,
         emp.email AS employee_email,
         emp.role_code AS employee_role_code,
         emp.department_id AS employee_department_id,
         d.name AS employee_department_name,
         des.title AS employee_designation_title,
         rev.full_name AS reviewer_name,
         ab.full_name AS assigned_by_name
       FROM kra_assignments ka
       JOIN employees emp ON emp.id = ka.employee_id
       LEFT JOIN departments d ON d.id = emp.department_id
       LEFT JOIN designations des ON des.id = emp.designation_id
       LEFT JOIN employees rev ON rev.id = ka.reviewer_employee_id
       LEFT JOIN employees ab ON ab.id = ka.assigned_by_employee_id
       ${whereClause}
       ORDER BY ka.updated_at DESC, ka.id DESC`,
      params,
      client,
    );

    if (res.rows.length === 0) return [];

    const assignmentIds = res.rows.map((r) => Number(r.id));
    const [tasksRes, auditRes] = await Promise.all([
      this.db.query(
        `SELECT
           kat.*,
           COALESCE(
             NULLIF(TRIM(kat.kpi_metric), ''),
             kti.kpi_metric
           ) AS kpi_metric
         FROM kra_assignment_tasks kat
         JOIN kra_assignments ka ON ka.id = kat.assignment_id
         LEFT JOIN kra_template_items kti
           ON kti.id = kat.source_kra_item_id
           OR (
             kat.source_kra_item_id IS NULL
             AND kti.template_id = ka.template_id
             AND LOWER(TRIM(kti.title)) = LOWER(TRIM(kat.title))
           )
         WHERE kat.assignment_id = ANY($1::bigint[])
         ORDER BY kat.assignment_id ASC, kat.sort_order ASC, kat.id ASC`,
        [assignmentIds],
        client,
      ),
      this.db.query(
        `SELECT
           aud.*,
           emp.full_name AS changed_by_name,
           emp.employee_code AS changed_by_code
         FROM kra_assignment_target_audit aud
         LEFT JOIN employees emp ON emp.id = aud.changed_by_employee_id
         WHERE aud.assignment_id = ANY($1::bigint[])
         ORDER BY aud.created_at DESC, aud.id DESC`,
        [assignmentIds],
        client,
      ),
    ]);

    return this.mapAssignmentRows(res.rows, tasksRes.rows, actor, auditRes.rows);
  }

  async createAssignments(
    actor: PerformanceActor,
    payload: CreateAssignmentPayload,
  ) {
    const templateId = assertPositiveInt(payload?.templateId, 'templateId');

    const rawIds = Array.isArray(payload?.employeeIds)
      ? payload.employeeIds
      : payload?.employeeId !== undefined
        ? [payload.employeeId]
        : [];

    if (rawIds.length === 0) {
      throw new BadRequestException(
        'Provide employeeId or a non-empty employeeIds array',
      );
    }

    const employeeIds = [
      ...new Set(rawIds.map((id) => assertPositiveInt(id, 'employeeId'))),
    ];

    const reviewCycle = String(payload?.reviewCycle ?? '').trim();
    if (reviewCycle.length < 2 || reviewCycle.length > 60) {
      throw new BadRequestException(
        'reviewCycle must be between 2 and 60 characters',
      );
    }

    const periodStart = parseStrictIsoDate(payload?.periodStart, 'periodStart');
    const periodEnd = parseStrictIsoDate(payload?.periodEnd, 'periodEnd');
    const dueDate = parseStrictIsoDate(payload?.dueDate, 'dueDate');

    if (periodEnd < periodStart) {
      throw new BadRequestException('periodEnd must be on or after periodStart');
    }
    if (dueDate < periodStart) {
      throw new BadRequestException('dueDate must be on or after periodStart');
    }

    const reviewerOverride =
      payload?.reviewerEmployeeId !== undefined &&
      payload?.reviewerEmployeeId !== null
        ? assertPositiveInt(payload.reviewerEmployeeId, 'reviewerEmployeeId')
        : null;

    const hrRemarks = payload?.hrRemarks?.trim() || null;

    // Validate optional custom task targets & weights if provided
    let normalizedCustomTasks: Array<{
      title: string;
      description: string;
      kpiMetric: string;
      targetValue: string;
      weightage: number;
    }> | null = null;

    if (Array.isArray(payload?.customTasks) && payload.customTasks.length > 0) {
      normalizedCustomTasks = payload.customTasks.map((t, idx) => {
        const title = String(t?.title ?? '').trim();
        if (!title) {
          throw new BadRequestException(`Custom task #${idx + 1}: title is required`);
        }
        const weightage = roundWeightage(Number(t?.weightage));
        if (!Number.isFinite(weightage) || weightage <= 0 || weightage > 100) {
          throw new BadRequestException(`Custom task "${title}": weightage must be > 0 and <= 100`);
        }
        return {
          title,
          description: String(t?.description ?? '').trim(),
          kpiMetric: String(t?.kpiMetric ?? '').trim(),
          targetValue: String(t?.targetValue ?? '').trim(),
          weightage,
        };
      });
      const customSum = roundWeightage(
        normalizedCustomTasks.reduce((s, t) => s + t.weightage, 0),
      );
      if (customSum !== TARGET_WEIGHTAGE) {
        throw new BadRequestException(
          `Custom KRA tasks weightage is ${customSum}%, must equal 100%`,
        );
      }
    }

    return this.db.withTransaction(async (client) => {
      const tplLock = await client.query(
        `SELECT * FROM kra_templates WHERE id = $1 FOR UPDATE`,
        [templateId],
      );
      const template = tplLock.rows[0];
      if (!template) {
        throw new NotFoundException(`KRA template #${templateId} not found`);
      }

      const itemsRes = await client.query(
        `SELECT *
         FROM kra_template_items
         WHERE template_id = $1
         ORDER BY sort_order ASC, id ASC`,
        [templateId],
      );
      const items = itemsRes.rows;
      if (items.length === 0) {
        throw new ConflictException(
          `KRA template "${template.name}" has no KRA tasks to assign`,
        );
      }

      const totalWeight = roundWeightage(
        items.reduce((sum, item) => sum + Number(item.weightage), 0),
      );
      if (totalWeight !== TARGET_WEIGHTAGE) {
        throw new ConflictException(
          `KRA template "${template.name}" weightage is ${totalWeight}%, must be 100% before assigning`,
        );
      }

      if (reviewerOverride !== null) {
        const revRes = await client.query(
          `SELECT id, is_active FROM employees WHERE id = $1`,
          [reviewerOverride],
        );
        if (!revRes.rows[0]?.is_active) {
          throw new BadRequestException('Invalid or inactive reviewerEmployeeId');
        }
      }

      const empRes = await client.query(
        `SELECT id, full_name, reporting_manager_id, is_active, status
         FROM employees
         WHERE id = ANY($1::bigint[])`,
        [employeeIds],
      );
      const empById = new Map<number, any>(
        empRes.rows.map((e) => [Number(e.id), e]),
      );

      for (const empId of employeeIds) {
        const emp = empById.get(empId);
        if (!emp || !emp.is_active || emp.status === 'INACTIVE') {
          throw new BadRequestException(`Employee #${empId} not found or inactive`);
        }
      }

      const dupRes = await client.query(
        `SELECT ka.employee_id, emp.full_name, ka.assignment_code
         FROM kra_assignments ka
         JOIN employees emp ON emp.id = ka.employee_id
         WHERE ka.template_id = $1
           AND ka.employee_id = ANY($2::bigint[])
           AND LOWER(TRIM(ka.review_cycle)) = LOWER(TRIM($3))
           AND ka.status <> 'CANCELLED'`,
        [templateId, employeeIds, reviewCycle],
      );
      if (dupRes.rows[0]) {
        const dup = dupRes.rows[0];
        throw new ConflictException(
          `Employee ${dup.full_name} already has an active assignment (${dup.assignment_code}) for "${template.name}" in cycle "${reviewCycle}"`,
        );
      }

      const createdIds: number[] = [];
      const year = new Date().getUTCFullYear();

      for (const empId of employeeIds) {
        const emp = empById.get(empId);
        const reviewerId =
          reviewerOverride ??
          (emp.reporting_manager_id ? Number(emp.reporting_manager_id) : null);

        const seqRes = await client.query(
          `SELECT nextval('kra_assignments_id_seq') AS next_id`,
        );
        const nextId = Number(seqRes.rows[0].next_id);
        const assignmentCode = `KRA-${year}-${String(nextId).padStart(3, '0')}`;

        await client.query(
          `INSERT INTO kra_assignments (
             id, assignment_code, template_id, template_name_snapshot,
             department_snapshot, employee_id, reviewer_employee_id,
             assigned_by_employee_id, review_cycle, period_start, period_end,
             due_date, status, overall_progress, hr_remarks
           )
           VALUES (
             $1, $2, $3, $4,
             $5, $6, $7,
             $8, $9, $10, $11,
             $12, 'ASSIGNED', 0, $13
           )`,
          [
            nextId,
            assignmentCode,
            templateId,
            template.name,
            template.department,
            empId,
            reviewerId,
            actor.employeeId,
            reviewCycle,
            periodStart,
            periodEnd,
            dueDate,
            hrRemarks,
          ],
        );

        const tasksToInsert = normalizedCustomTasks
          ? normalizedCustomTasks.map((ct, i) => ({
              sourceId: items[i]?.id ?? null,
              title: ct.title,
              description: ct.description,
              kpiMetric: ct.kpiMetric || null,
              targetValue: ct.targetValue || null,
              weightage: ct.weightage,
            }))
          : items.map((item) => ({
              sourceId: item.id,
              title: item.title,
              description: item.description ?? '',
              kpiMetric: item.kpi_metric ?? null,
              targetValue: null,
              weightage: Number(item.weightage),
            }));

        for (let i = 0; i < tasksToInsert.length; i += 1) {
          const t = tasksToInsert[i];
          await client.query(
            `INSERT INTO kra_assignment_tasks (
               assignment_id, source_kra_item_id, title, description,
               kpi_metric, target_value, weightage, sort_order, status, progress_percent
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'PENDING', 0)`,
            [
              nextId,
              t.sourceId,
              t.title,
              t.description,
              t.kpiMetric,
              t.targetValue,
              t.weightage,
              i + 1,
            ],
          );
        }

        createdIds.push(nextId);
      }

      const createdAssignments = await this.fetchAssignmentRows(
        `WHERE ka.id = ANY($1::bigint[])`,
        [createdIds],
        client,
        actor,
      );

      return {
        createdCount: createdAssignments.length,
        assignments: createdAssignments,
      };
    });
  }

  async listAssignments(
    actor: PerformanceActor,
    filters: {
      status?: string;
      templateId?: string;
      employeeId?: string;
      departmentId?: string;
      reviewCycle?: string;
      search?: string;
    },
  ) {
    const conditions: string[] = [];
    const params: any[] = [];

    if (actor.roleCode === 'EMPLOYEE' || actor.roleCode === 'INTERVIEWER') {
      params.push(actor.employeeId);
      conditions.push(
        `(ka.employee_id = $${params.length} OR ka.reviewer_employee_id = $${params.length})`,
      );
    } else if (actor.roleCode === 'DEPT_MANAGER') {
      params.push(actor.departmentId);
      const deptParam = `$${params.length}`;
      params.push(actor.employeeId);
      const empParam = `$${params.length}`;
      conditions.push(
        `(emp.department_id = ${deptParam} OR ka.reviewer_employee_id = ${empParam} OR ka.employee_id = ${empParam})`,
      );
    } else if (filters.departmentId) {
      const deptId = assertPositiveInt(filters.departmentId, 'departmentId');
      params.push(deptId);
      conditions.push(`emp.department_id = $${params.length}`);
    }

    if (filters.status) {
      const normalizedStatus = filters.status
        .trim()
        .toUpperCase() as AssignmentStatus;
      if (!ALLOWED_ASSIGNMENT_STATUSES.includes(normalizedStatus)) {
        throw new BadRequestException(
          `status must be one of: ${ALLOWED_ASSIGNMENT_STATUSES.join(', ')}`,
        );
      }
      params.push(normalizedStatus);
      conditions.push(`ka.status = $${params.length}`);
    }

    if (filters.templateId) {
      const tplId = assertPositiveInt(filters.templateId, 'templateId');
      params.push(tplId);
      conditions.push(`ka.template_id = $${params.length}`);
    }

    if (filters.employeeId) {
      const empId = assertPositiveInt(filters.employeeId, 'employeeId');
      params.push(empId);
      conditions.push(`ka.employee_id = $${params.length}`);
    }

    if (filters.reviewCycle && filters.reviewCycle.trim() !== '') {
      params.push(filters.reviewCycle.trim());
      conditions.push(`LOWER(ka.review_cycle) = LOWER($${params.length})`);
    }

    if (filters.search && filters.search.trim() !== '') {
      params.push(`%${filters.search.trim()}%`);
      conditions.push(
        `(
          ka.assignment_code ILIKE $${params.length}
          OR ka.template_name_snapshot ILIKE $${params.length}
          OR ka.review_cycle ILIKE $${params.length}
          OR emp.full_name ILIKE $${params.length}
          OR emp.employee_code ILIKE $${params.length}
        )`,
      );
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    return this.fetchAssignmentRows(whereClause, params, undefined, actor);
  }

  async getMyAssignments(actor: PerformanceActor) {
    return this.fetchAssignmentRows(
      `WHERE ka.employee_id = $1`,
      [actor.employeeId],
      undefined,
      actor,
    );
  }

  private assertAssignmentReadAccess(actor: PerformanceActor, assignment: any) {
    const perms = getKraAssignmentPermissions(actor, assignment);
    if (
      perms.isHrOrAdmin ||
      perms.isAssignee ||
      perms.isAssignedReviewer ||
      perms.isDeptManager
    ) {
      return;
    }
    throw new ForbiddenException(
      'You do not have permission to view this KRA assignment',
    );
  }

  async getAssignmentById(actor: PerformanceActor, id: number) {
    const assignmentId = assertPositiveInt(id, 'assignmentId');
    const rows = await this.fetchAssignmentRows(
      `WHERE ka.id = $1`,
      [assignmentId],
      undefined,
      actor,
    );
    const assignment = rows[0];
    if (!assignment) {
      throw new NotFoundException(`KRA assignment #${assignmentId} not found`);
    }
    this.assertAssignmentReadAccess(actor, assignment);
    return assignment;
  }

  async updateTaskProgress(
    actor: PerformanceActor,
    assignmentIdRaw: number,
    taskIdRaw: number,
    payload: UpdateTaskProgressPayload,
  ) {
    const assignmentId = assertPositiveInt(assignmentIdRaw, 'assignmentId');
    const taskId = assertPositiveInt(taskIdRaw, 'taskId');

    return this.db.withTransaction(async (client) => {
      const assignLock = await client.query(
        `SELECT ka.*, emp.department_id AS employee_department_id
         FROM kra_assignments ka
         JOIN employees emp ON emp.id = ka.employee_id
         WHERE ka.id = $1
         FOR UPDATE OF ka`,
        [assignmentId],
      );
      const assignment = assignLock.rows[0];
      if (!assignment) {
        throw new NotFoundException(`KRA assignment #${assignmentId} not found`);
      }

      await this.syncEffectiveAssignmentStatus(client, assignment);

      const perms = getKraAssignmentPermissions(actor, assignment);
      if (
        !perms.isAssignee &&
        !perms.isHrOrAdmin &&
        !perms.isAssignedReviewer &&
        !perms.isDeptManager
      ) {
        throw new ForbiddenException(
          'You do not have permission to update this KRA task',
        );
      }

      assertTaskPayloadAllowed(
        perms,
        assignment.assignment_code,
        assignment.status,
        payload,
      );

      const taskLock = await client.query(
        `SELECT * FROM kra_assignment_tasks WHERE id = $1 AND assignment_id = $2 FOR UPDATE`,
        [taskId, assignmentId],
      );
      const task = taskLock.rows[0];
      if (!task) {
        throw new NotFoundException(
          `KRA task #${taskId} not found in assignment #${assignmentId}`,
        );
      }

      let nextProgress = Number(task.progress_percent);
      if (payload.progressPercent !== undefined) {
        const parsed = Number(payload.progressPercent);
        if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
          throw new BadRequestException(
            'progressPercent must be a number between 0 and 100',
          );
        }
        nextProgress = roundWeightage(parsed);
      }

      let nextTaskStatus = task.status as TaskStatus;
      if (payload.status !== undefined) {
        const normalized = String(payload.status)
          .trim()
          .toUpperCase() as TaskStatus;
        if (!ALLOWED_TASK_STATUSES.includes(normalized)) {
          throw new BadRequestException(
            `status must be one of: ${ALLOWED_TASK_STATUSES.join(', ')}`,
          );
        }
        nextTaskStatus = normalized;
        if (nextTaskStatus === 'COMPLETED') {
          nextProgress = 100;
        } else if (nextTaskStatus === 'PENDING') {
          nextProgress = 0;
        } else if (nextTaskStatus === 'IN_PROGRESS' && nextProgress === 100) {
          nextProgress = 99;
        }
      } else if (payload.progressPercent !== undefined) {
        if (nextProgress === 100) nextTaskStatus = 'COMPLETED';
        else if (nextProgress > 0) nextTaskStatus = 'IN_PROGRESS';
        else nextTaskStatus = 'PENDING';
      }

      let nextSelfRating =
        task.self_rating !== null ? Number(task.self_rating) : null;
      if (payload.selfRating !== undefined) {
        if (payload.selfRating === null) {
          nextSelfRating = null;
        } else {
          const parsed = Number(payload.selfRating);
          if (!Number.isFinite(parsed) || parsed < 0 || parsed > 10) {
            throw new BadRequestException('selfRating must be between 0 and 10');
          }
          nextSelfRating = roundWeightage(parsed);
        }
      }

      let nextManagerRating =
        task.manager_rating !== null ? Number(task.manager_rating) : null;
      if (payload.managerRating !== undefined) {
        if (payload.managerRating === null) {
          nextManagerRating = null;
        } else {
          const parsed = Number(payload.managerRating);
          if (!Number.isFinite(parsed) || parsed < 0 || parsed > 10) {
            throw new BadRequestException('managerRating must be between 0 and 10');
          }
          nextManagerRating = roundWeightage(parsed);
        }
      }

      const nextKpiMetric =
        payload.kpiMetric !== undefined
          ? payload.kpiMetric?.trim() || null
          : task.kpi_metric;
      const nextTargetValue =
        payload.targetValue !== undefined
          ? payload.targetValue?.trim() || null
          : task.target_value;
      const nextSelfComments =
        payload.selfComments !== undefined
          ? payload.selfComments?.trim() || null
          : task.self_comments;
      const nextManagerComments =
        payload.managerComments !== undefined
          ? payload.managerComments?.trim() || null
          : task.manager_comments;

      await client.query(
        `UPDATE kra_assignment_tasks
         SET progress_percent = $1,
             status = $2::varchar,
             kpi_metric = $3,
             target_value = $4,
             self_rating = $5,
             self_comments = $6,
             manager_rating = $7,
             manager_comments = $8,
             completed_at = CASE
               WHEN $2::varchar = 'COMPLETED' THEN COALESCE(completed_at, NOW())
               ELSE NULL
             END,
             updated_at = NOW()
         WHERE id = $9`,
        [
          nextProgress,
          nextTaskStatus,
          nextKpiMetric,
          nextTargetValue,
          nextSelfRating,
          nextSelfComments,
          nextManagerRating,
          nextManagerComments,
          taskId,
        ],
      );

      if (payload.kpiMetric !== undefined || payload.targetValue !== undefined) {
        await this.recordTargetAuditAndSyncAppraisals(client, {
          assignmentId,
          taskId,
          taskTitle: task.title,
          assignmentStatus: assignment.status,
          actorEmployeeId: actor.employeeId,
          previousKpiMetric: task.kpi_metric ?? null,
          newKpiMetric: nextKpiMetric,
          previousTargetValue: task.target_value ?? null,
          newTargetValue: nextTargetValue,
        });
      }

      const allTasksRes = await client.query(
        `SELECT weightage, progress_percent, status, manager_rating
         FROM kra_assignment_tasks
         WHERE assignment_id = $1`,
        [assignmentId],
      );

      const overallProgress = roundWeightage(
        allTasksRes.rows.reduce(
          (sum, row) =>
            sum + (Number(row.progress_percent) * Number(row.weightage)) / 100,
          0,
        ),
      );

      const hasAnyManagerRating = allTasksRes.rows.some(
        (row) => row.manager_rating !== null,
      );
      const weightedScore = hasAnyManagerRating
        ? roundWeightage(
            allTasksRes.rows.reduce(
              (sum, row) =>
                sum +
                (Number(row.manager_rating ?? 0) * Number(row.weightage)) / 10,
              0,
            ),
          )
        : null;

      let nextAssignmentStatus = assignment.status as AssignmentStatus;
      if (
        (nextAssignmentStatus === 'ASSIGNED' || nextAssignmentStatus === 'ACKNOWLEDGED') &&
        allTasksRes.rows.some(
          (row) => Number(row.progress_percent) > 0 || row.status !== 'PENDING',
        )
      ) {
        nextAssignmentStatus = 'IN_PROGRESS';
      }

      await client.query(
        `UPDATE kra_assignments
         SET overall_progress = $1,
             weighted_score = $2,
             status = $3,
             updated_at = NOW()
         WHERE id = $4`,
        [overallProgress, weightedScore, nextAssignmentStatus, assignmentId],
      );

      const updatedRows = await this.fetchAssignmentRows(
        `WHERE ka.id = $1`,
        [assignmentId],
        client,
        actor,
      );
      return updatedRows[0];
    });
  }

  private async recordTargetAuditAndSyncAppraisals(
    client: PoolClient,
    params: {
      assignmentId: number;
      taskId: number;
      taskTitle: string;
      assignmentStatus: string;
      actorEmployeeId: number;
      previousKpiMetric: string | null;
      newKpiMetric: string | null;
      previousTargetValue: string | null;
      newTargetValue: string | null;
      changeReason?: string | null;
    },
  ) {
    const prevKpi = params.previousKpiMetric?.trim() || null;
    const nextKpi = params.newKpiMetric?.trim() || null;
    const prevTarget = params.previousTargetValue?.trim() || null;
    const nextTarget = params.newTargetValue?.trim() || null;

    if (prevKpi === nextKpi && prevTarget === nextTarget) {
      return false;
    }

    await client.query(
      `INSERT INTO kra_assignment_target_audit (
         assignment_id, task_id, task_title_snapshot,
         previous_kpi_metric, new_kpi_metric,
         previous_target_value, new_target_value,
         change_reason, changed_by_employee_id, assignment_status_snapshot
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        params.assignmentId,
        params.taskId,
        params.taskTitle,
        prevKpi,
        nextKpi,
        prevTarget,
        nextTarget,
        params.changeReason?.trim() || null,
        params.actorEmployeeId,
        params.assignmentStatus,
      ],
    );

    // Reflect updated KPI/Target in open appraisals without touching submitted achievements or ratings
    await client.query(
      `UPDATE appraisal_rating_items ari
       SET kpi_metric = $1,
           target_value = $2,
           updated_at = NOW()
       FROM employee_appraisals ea
       WHERE ea.id = ari.appraisal_id
         AND ari.source_kra_task_id = $3
         AND ea.status NOT IN ('HR_APPROVED', 'COMPLETED')`,
      [nextKpi, nextTarget, params.taskId],
    );

    return true;
  }

  async updateAssignmentTargets(
    actor: PerformanceActor,
    id: number,
    payload: UpdateAssignmentTargetsPayload,
  ) {
    const assignmentId = assertPositiveInt(id, 'assignmentId');

    const rootDisallowedKeys = Object.keys(payload ?? {}).filter(
      (k) => k !== 'tasks' && k !== 'reason',
    );
    if (rootDisallowedKeys.length > 0) {
      throw new ForbiddenException(
        `Unauthorized fields cannot be modified via target update: ${rootDisallowedKeys.join(', ')}`,
      );
    }

    if (!Array.isArray(payload?.tasks) || payload.tasks.length === 0) {
      throw new BadRequestException('Provide a non-empty tasks array to update');
    }

    const changeReason =
      payload?.reason !== undefined && payload?.reason !== null
        ? String(payload.reason).trim() || null
        : null;
    if (changeReason && changeReason.length > 300) {
      throw new BadRequestException('reason must be 300 characters or fewer');
    }

    const normalizedTasks = payload.tasks.map((item) => {
      const itemDisallowedKeys = Object.keys(item ?? {}).filter(
        (k) => k !== 'taskId' && k !== 'kpiMetric' && k !== 'targetValue',
      );
      if (itemDisallowedKeys.length > 0) {
        throw new ForbiddenException(
          `Only KPI/Metric and Specific Target can be updated here (disallowed: ${itemDisallowedKeys.join(', ')})`,
        );
      }

      const taskId = assertPositiveInt(item?.taskId, 'taskId');
      const hasKpi = item?.kpiMetric !== undefined;
      const hasTarget = item?.targetValue !== undefined;
      if (!hasKpi && !hasTarget) {
        throw new BadRequestException(
          `Task #${taskId} must include kpiMetric or targetValue`,
        );
      }

      const kpiMetric = hasKpi
        ? String(item.kpiMetric ?? '').trim() || null
        : undefined;
      const targetValue = hasTarget
        ? String(item.targetValue ?? '').trim() || null
        : undefined;

      if (kpiMetric && kpiMetric.length > 150) {
        throw new BadRequestException(
          'kpiMetric must be 150 characters or fewer',
        );
      }
      if (targetValue && targetValue.length > 240) {
        throw new BadRequestException(
          'targetValue must be 240 characters or fewer',
        );
      }

      return { taskId, kpiMetric, targetValue };
    });

    return this.db.withTransaction(async (client) => {
      const lockRes = await client.query(
        `SELECT ka.*, emp.department_id AS employee_department_id
         FROM kra_assignments ka
         JOIN employees emp ON emp.id = ka.employee_id
         WHERE ka.id = $1
         FOR UPDATE OF ka`,
        [assignmentId],
      );
      const assignment = lockRes.rows[0];
      if (!assignment) {
        throw new NotFoundException(`KRA assignment #${assignmentId} not found`);
      }

      await this.syncEffectiveAssignmentStatus(client, assignment);

      const perms = getKraAssignmentPermissions(actor, assignment);
      if (!perms.isHrOrAdmin || perms.isAssignee) {
        throw new ForbiddenException(
          'Only HR Admin or Admin can update assigned KPI/Metric and Specific Target for employees',
        );
      }
      if (!perms.canUpdateAssignedTargets) {
        throw new ConflictException(
          `Assigned KPI/Metric and Specific Target cannot be updated while assignment ${assignment.assignment_code} is ${assignment.status}`,
        );
      }

      const existingTasksRes = await client.query(
        `SELECT
           kat.*,
           COALESCE(
             NULLIF(TRIM(kat.kpi_metric), ''),
             kti.kpi_metric
           ) AS effective_kpi_metric
         FROM kra_assignment_tasks kat
         JOIN kra_assignments ka ON ka.id = kat.assignment_id
         LEFT JOIN kra_template_items kti
           ON kti.id = kat.source_kra_item_id
           OR (
             kat.source_kra_item_id IS NULL
             AND kti.template_id = ka.template_id
             AND LOWER(TRIM(kti.title)) = LOWER(TRIM(kat.title))
           )
         WHERE kat.assignment_id = $1
         FOR UPDATE OF kat`,
        [assignmentId],
      );
      const taskById = new Map<number, any>(
        existingTasksRes.rows.map((row) => [Number(row.id), row]),
      );

      let updatedAny = false;
      for (const item of normalizedTasks) {
        const existingTask = taskById.get(item.taskId);
        if (!existingTask) {
          throw new NotFoundException(
            `KRA task #${item.taskId} not found in assignment #${assignmentId}`,
          );
        }

        const nextKpi =
          item.kpiMetric !== undefined
            ? item.kpiMetric
            : (existingTask.kpi_metric ?? null);
        const nextTarget =
          item.targetValue !== undefined
            ? item.targetValue
            : (existingTask.target_value ?? null);

        const changed = await this.recordTargetAuditAndSyncAppraisals(client, {
          assignmentId,
          taskId: item.taskId,
          taskTitle: existingTask.title,
          assignmentStatus: assignment.status,
          actorEmployeeId: actor.employeeId,
          previousKpiMetric: existingTask.effective_kpi_metric ?? null,
          newKpiMetric: nextKpi,
          previousTargetValue: existingTask.target_value ?? null,
          newTargetValue: nextTarget,
          changeReason,
        });

        if (changed) {
          await client.query(
            `UPDATE kra_assignment_tasks
             SET kpi_metric = $1,
                 target_value = $2,
                 updated_at = NOW()
             WHERE id = $3 AND assignment_id = $4`,
            [nextKpi, nextTarget, item.taskId, assignmentId],
          );
          updatedAny = true;
        }
      }

      if (updatedAny) {
        await client.query(
          `UPDATE kra_assignments SET updated_at = NOW() WHERE id = $1`,
          [assignmentId],
        );
      }

      const updatedRows = await this.fetchAssignmentRows(
        `WHERE ka.id = $1`,
        [assignmentId],
        client,
        actor,
      );
      return updatedRows[0];
    });
  }

  async updateAssignmentStatus(
    actor: PerformanceActor,
    id: number,
    payload: UpdateAssignmentStatusPayload,
  ) {
    const assignmentId = assertPositiveInt(id, 'assignmentId');
    const nextStatus = String(payload?.status ?? '')
      .trim()
      .toUpperCase() as AssignmentStatus;

    if (!ALLOWED_ASSIGNMENT_STATUSES.includes(nextStatus)) {
      throw new BadRequestException(
        `status must be one of: ${ALLOWED_ASSIGNMENT_STATUSES.join(', ')}`,
      );
    }

    return this.db.withTransaction(async (client) => {
      const lockRes = await client.query(
        `SELECT ka.*, emp.department_id AS employee_department_id
         FROM kra_assignments ka
         JOIN employees emp ON emp.id = ka.employee_id
         WHERE ka.id = $1
         FOR UPDATE OF ka`,
        [assignmentId],
      );
      const existing = lockRes.rows[0];
      if (!existing) {
        throw new NotFoundException(`KRA assignment #${assignmentId} not found`);
      }

      await this.syncEffectiveAssignmentStatus(client, existing);

      const currentStatus = existing.status as AssignmentStatus;
      if (currentStatus === nextStatus) {
        throw new ConflictException(
          `Assignment ${existing.assignment_code} is already in status ${nextStatus}`,
        );
      }

      const perms = getKraAssignmentPermissions(actor, existing);
      if (
        !perms.isAssignee &&
        !perms.isHrOrAdmin &&
        !perms.isAssignedReviewer &&
        !perms.isDeptManager
      ) {
        throw new ForbiddenException(
          'You do not have permission to update this assignment status',
        );
      }

      assertAssignmentStatusChangeAllowed(
        perms,
        existing.assignment_code,
        currentStatus,
        nextStatus,
        payload,
      );

      await client.query(
        `UPDATE kra_assignments
         SET status = $1::varchar,
             employee_remarks = COALESCE($2, employee_remarks),
             manager_remarks = COALESCE($3, manager_remarks),
             hr_remarks = COALESCE($4, hr_remarks),
             acknowledged_at = CASE
               WHEN $1::varchar = 'ACKNOWLEDGED' THEN COALESCE(acknowledged_at, NOW())
               ELSE acknowledged_at
             END,
             locked_at = CASE
               WHEN $1::varchar = 'LOCKED' THEN COALESCE(locked_at, NOW())
               ELSE locked_at
             END,
             submitted_at = CASE
               WHEN $1::varchar = 'SUBMITTED' THEN COALESCE(submitted_at, NOW())
               ELSE submitted_at
             END,
             reviewed_at = CASE
               WHEN $1::varchar = 'REVIEWED' THEN COALESCE(reviewed_at, NOW())
               ELSE reviewed_at
             END,
             completed_at = CASE
               WHEN $1::varchar = 'COMPLETED' THEN COALESCE(completed_at, NOW())
               ELSE completed_at
             END,
             updated_at = NOW()
         WHERE id = $5`,
        [
          nextStatus,
          payload?.employeeRemarks?.trim() || null,
          payload?.managerRemarks?.trim() || null,
          payload?.hrRemarks?.trim() || null,
          assignmentId,
        ],
      );

      const updatedRows = await this.fetchAssignmentRows(
        `WHERE ka.id = $1`,
        [assignmentId],
        client,
        actor,
      );
      return updatedRows[0];
    });
  }

  async updateAssignment(
    actor: PerformanceActor,
    id: number,
    payload: UpdateAssignmentPayload,
  ) {
    const assignmentId = assertPositiveInt(id, 'assignmentId');
    const allowedKeys = new Set([
      'reviewerEmployeeId',
      'reviewCycle',
      'periodStart',
      'periodEnd',
      'dueDate',
      'hrRemarks',
    ]);
    const disallowedKeys = Object.keys(payload ?? {}).filter(
      (k) => !allowedKeys.has(k),
    );
    if (disallowedKeys.length > 0) {
      throw new ForbiddenException(
        `Unauthorized fields cannot be modified here: ${disallowedKeys.join(', ')}`,
      );
    }

    return this.db.withTransaction(async (client) => {
      const lockRes = await client.query(
        `SELECT ka.*, emp.department_id AS employee_department_id
         FROM kra_assignments ka
         JOIN employees emp ON emp.id = ka.employee_id
         WHERE ka.id = $1
         FOR UPDATE OF ka`,
        [assignmentId],
      );
      const existing = lockRes.rows[0];
      if (!existing) {
        throw new NotFoundException(`KRA assignment #${assignmentId} not found`);
      }

      await this.syncEffectiveAssignmentStatus(client, existing);

      const perms = getKraAssignmentPermissions(actor, existing);
      if (!perms.isHrOrAdmin) {
        throw new ForbiddenException(
          'Only HR Admin or Admin can edit assignment details',
        );
      }
      if (perms.isFrozen) {
        throw new ConflictException(
          `Assignment ${existing.assignment_code} cannot be edited in status ${existing.status}`,
        );
      }

      const reviewCycle =
        payload?.reviewCycle !== undefined
          ? String(payload.reviewCycle).trim()
          : String(existing.review_cycle).trim();
      if (reviewCycle.length < 2 || reviewCycle.length > 60) {
        throw new BadRequestException(
          'reviewCycle must be between 2 and 60 characters',
        );
      }

      const periodStart = parseStrictIsoDate(
        payload?.periodStart ?? toIsoDateOnly(existing.period_start),
        'periodStart',
      );
      const periodEnd = parseStrictIsoDate(
        payload?.periodEnd ?? toIsoDateOnly(existing.period_end),
        'periodEnd',
      );
      const dueDate = parseStrictIsoDate(
        payload?.dueDate ?? toIsoDateOnly(existing.due_date),
        'dueDate',
      );

      if (periodEnd < periodStart) {
        throw new BadRequestException(
          'periodEnd must be on or after periodStart',
        );
      }
      if (dueDate < periodStart) {
        throw new BadRequestException(
          'dueDate must be on or after periodStart',
        );
      }

      let reviewerEmployeeId: number | null =
        existing.reviewer_employee_id !== null &&
        existing.reviewer_employee_id !== undefined
          ? Number(existing.reviewer_employee_id)
          : null;

      if (payload?.reviewerEmployeeId !== undefined) {
        if (
          payload.reviewerEmployeeId === null ||
          (payload.reviewerEmployeeId as unknown) === ''
        ) {
          reviewerEmployeeId = null;
        } else {
          reviewerEmployeeId = assertPositiveInt(
            payload.reviewerEmployeeId,
            'reviewerEmployeeId',
          );
          if (reviewerEmployeeId === Number(existing.employee_id)) {
            throw new BadRequestException(
              'An employee cannot be assigned as their own reviewer',
            );
          }
          const revRes = await client.query(
            `SELECT id, is_active, status FROM employees WHERE id = $1`,
            [reviewerEmployeeId],
          );
          const rev = revRes.rows[0];
          if (!rev || !rev.is_active || rev.status === 'INACTIVE') {
            throw new BadRequestException(
              `Reviewer employee #${reviewerEmployeeId} not found or inactive`,
            );
          }
        }
      }

      if (existing.template_id) {
        const dupRes = await client.query(
          `SELECT id, assignment_code
           FROM kra_assignments
           WHERE employee_id = $1
             AND template_id = $2
             AND LOWER(TRIM(review_cycle)) = LOWER(TRIM($3))
             AND status <> 'CANCELLED'
             AND id <> $4`,
          [existing.employee_id, existing.template_id, reviewCycle, assignmentId],
        );
        if (dupRes.rows[0]) {
          throw new ConflictException(
            `Employee already has another active assignment (${dupRes.rows[0].assignment_code}) for this template in cycle "${reviewCycle}"`,
          );
        }
      }

      const hrRemarks =
        payload?.hrRemarks !== undefined
          ? payload.hrRemarks?.trim() || null
          : existing.hr_remarks;

      await client.query(
        `UPDATE kra_assignments
         SET reviewer_employee_id = $1,
             review_cycle = $2,
             period_start = $3,
             period_end = $4,
             due_date = $5,
             hr_remarks = $6,
             updated_at = NOW()
         WHERE id = $7`,
        [
          reviewerEmployeeId,
          reviewCycle,
          periodStart,
          periodEnd,
          dueDate,
          hrRemarks,
          assignmentId,
        ],
      );

      const updatedRows = await this.fetchAssignmentRows(
        `WHERE ka.id = $1`,
        [assignmentId],
        client,
        actor,
      );
      return updatedRows[0];
    });
  }

  async deleteAssignment(id: number) {
    const assignmentId = assertPositiveInt(id, 'assignmentId');

    return this.db.withTransaction(async (client) => {
      const lockRes = await client.query(
        `SELECT id, assignment_code, status FROM kra_assignments WHERE id = $1 FOR UPDATE`,
        [assignmentId],
      );
      const existing = lockRes.rows[0];
      if (!existing) {
        throw new NotFoundException(`KRA assignment #${assignmentId} not found`);
      }
      if (existing.status === 'COMPLETED' || existing.status === 'LOCKED') {
        throw new ConflictException(
          `${existing.status} assignment ${existing.assignment_code} cannot be deleted`,
        );
      }

      await client.query(`DELETE FROM kra_assignments WHERE id = $1`, [
        assignmentId,
      ]);

      return {
        deleted: true,
        id: assignmentId,
        assignmentCode: existing.assignment_code,
      };
    });
  }
}
