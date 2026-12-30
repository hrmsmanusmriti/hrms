import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PoolClient } from 'pg';
import {
  ALLOWED_APPRAISAL_STATUSES,
  EmployeeAppraisalStatus,
  resolveRatingBand,
  roundWeightage,
} from '../../common/performance.constants';
import { DatabaseService } from '../../database/database.service';
import {
  PerformanceActor,
  getEmployeeAppraisalPermissions,
} from '../performance.permissions';
import {
  AssignAppraisalReviewerPayload,
  HrApproveAppraisalPayload,
  SubmitReviewPayload,
} from '../performance.types';
import { assertPositiveInt, formatKraProgressSummary } from '../performance.utils';

@Injectable()
export class EmployeeAppraisalsService {
  constructor(private readonly db: DatabaseService) {}

  private async hasAnotherActiveHrApprover(
    client: PoolClient,
    excludedEmployeeId: number,
  ): Promise<boolean> {
    const res = await client.query(
      `SELECT 1
       FROM employees
       WHERE id <> $1
         AND role_code IN ('HR_ADMIN', 'ADMIN')
         AND is_active = TRUE
         AND status <> 'INACTIVE'
       LIMIT 1`,
      [excludedEmployeeId],
    );
    return res.rows.length > 0;
  }

  private async syncLinkedKraAssignmentStatus(
    client: PoolClient,
    kraAssignmentId: unknown,
    targetStatus: 'LOCKED' | 'COMPLETED',
  ): Promise<void> {
    if (!kraAssignmentId) return;
    if (targetStatus === 'LOCKED') {
      await client.query(
        `UPDATE kra_assignments
         SET status = 'LOCKED',
             locked_at = COALESCE(locked_at, NOW()),
             updated_at = NOW()
         WHERE id = $1
           AND status NOT IN ('LOCKED', 'COMPLETED', 'CANCELLED')`,
        [kraAssignmentId],
      );
      return;
    }

    await client.query(
      `UPDATE kra_assignments
       SET status = 'COMPLETED',
           locked_at = COALESCE(locked_at, NOW()),
           completed_at = COALESCE(completed_at, NOW()),
           updated_at = NOW()
       WHERE id = $1
         AND status NOT IN ('COMPLETED', 'CANCELLED')`,
      [kraAssignmentId],
    );
  }

  private async fetchAppraisals(
    whereClause: string,
    params: any[],
    client?: PoolClient,
    actor?: PerformanceActor,
  ) {
    const res = await this.db.query(
      `SELECT
         ea.*,
         ac.cycle_code,
         ac.cycle_name,
         ac.kra_period_start,
         ac.kra_period_end,
         ac.self_review_deadline,
         ac.manager_review_deadline,
         ac.hr_calibration_deadline,
         atpl.name AS appraisal_template_name,
         atpl.include_self_review,
         atpl.include_manager_review,
         atpl.include_hr_review,
         rs.name AS rating_scale_name,
         rs.min_value AS rating_scale_min,
         rs.max_value AS rating_scale_max,
         rs.labels AS rating_scale_labels,
         ka.assignment_code AS kra_assignment_code,
         emp.employee_code,
         emp.full_name AS employee_name,
         emp.email AS employee_email,
         emp.department_id AS employee_department_id,
         d.name AS employee_department_name,
         des.title AS employee_designation_title,
         rev.full_name AS reviewer_name
       FROM employee_appraisals ea
       JOIN appraisal_cycles ac ON ac.id = ea.cycle_id
       JOIN appraisal_templates atpl ON atpl.id = ea.appraisal_template_id
       JOIN rating_scales rs ON rs.id = atpl.rating_scale_id
       JOIN employees emp ON emp.id = ea.employee_id
       LEFT JOIN departments d ON d.id = emp.department_id
       LEFT JOIN designations des ON des.id = emp.designation_id
       LEFT JOIN employees rev ON rev.id = ea.reviewer_id
       LEFT JOIN kra_assignments ka ON ka.id = ea.kra_assignment_id
       ${whereClause}
       ORDER BY ea.updated_at DESC, ea.id DESC`,
      params,
      client,
    );

    if (res.rows.length === 0) return [];

    const appraisalIds = res.rows.map((r) => Number(r.id));
    const statusByAppId = new Map<number, string>(
      res.rows.map((r) => [Number(r.id), String(r.status)]),
    );
    const itemsRes = await this.db.query(
      `SELECT
         ari.*,
         kat.status AS kra_task_status,
         kat.progress_percent AS kra_task_progress_percent,
         kat.self_comments AS kra_task_self_comments
       FROM appraisal_rating_items ari
       LEFT JOIN kra_assignment_tasks kat ON kat.id = ari.source_kra_task_id
       WHERE ari.appraisal_id = ANY($1::bigint[])
       ORDER BY ari.appraisal_id ASC, ari.item_type DESC, ari.sort_order ASC, ari.id ASC`,
      [appraisalIds],
      client,
    );

    const itemsByApp = new Map<number, any[]>();
    for (const item of itemsRes.rows) {
      const aid = Number(item.appraisal_id);
      const appStatus = statusByAppId.get(aid);
      const isLiveKraWindow =
        appStatus === 'DRAFT' || appStatus === 'PENDING_SELF';
      const bucket = itemsByApp.get(aid) ?? [];
      const actualAchievement =
        item.item_type === 'KRA' && isLiveKraWindow && item.kra_task_status !== null
          ? formatKraProgressSummary(
              item.kra_task_status,
              item.kra_task_progress_percent,
              item.kra_task_self_comments,
            )
          : (item.actual_achievement ?? '');

      bucket.push({
        id: Number(item.id),
        itemType: item.item_type,
        sourceKraTaskId: item.source_kra_task_id
          ? Number(item.source_kra_task_id)
          : null,
        sourceCompetencyId: item.source_competency_id
          ? Number(item.source_competency_id)
          : null,
        itemTitle: item.item_title,
        description: item.description ?? '',
        kpiMetric: item.kpi_metric ?? '',
        targetValue: item.target_value ?? '',
        weightage: Number(item.weightage),
        sortOrder: Number(item.sort_order),
        actualAchievement,
        selfRating: item.self_rating !== null ? Number(item.self_rating) : null,
        selfComments: item.self_comments ?? '',
        managerRating:
          item.manager_rating !== null ? Number(item.manager_rating) : null,
        managerComments: item.manager_comments ?? '',
        weightedPoints:
          item.weighted_points !== null ? Number(item.weighted_points) : null,
      });
      itemsByApp.set(aid, bucket);
    }

    return res.rows.map((r) => {
      const id = Number(r.id);
      const allItems = itemsByApp.get(id) ?? [];
      return {
        id,
        appraisalCode: r.appraisal_code,
        cycleId: Number(r.cycle_id),
        cycleCode: r.cycle_code,
        cycleName: r.cycle_name,
        kraPeriodStart: r.kra_period_start,
        kraPeriodEnd: r.kra_period_end,
        selfReviewDeadline: r.self_review_deadline,
        managerReviewDeadline: r.manager_review_deadline,
        hrCalibrationDeadline: r.hr_calibration_deadline,
        employeeId: Number(r.employee_id),
        employeeCode: r.employee_code,
        employeeName: r.employee_name,
        employeeEmail: r.employee_email,
        employeeDepartmentId: r.employee_department_id
          ? Number(r.employee_department_id)
          : null,
        employeeDepartmentName: r.employee_department_name ?? null,
        employeeDesignationTitle: r.employee_designation_title ?? null,
        reviewerId: r.reviewer_id ? Number(r.reviewer_id) : null,
        reviewerName: r.reviewer_name ?? null,
        appraisalTemplateId: Number(r.appraisal_template_id),
        appraisalTemplateName: r.appraisal_template_name,
        kraAssignmentId: r.kra_assignment_id ? Number(r.kra_assignment_id) : null,
        kraAssignmentCode: r.kra_assignment_code ?? null,
        ratingScale: {
          name: r.rating_scale_name,
          minValue: Number(r.rating_scale_min),
          maxValue: Number(r.rating_scale_max),
          labels: Array.isArray(r.rating_scale_labels)
            ? r.rating_scale_labels
            : [],
        },
        includeSelfReview: Boolean(r.include_self_review),
        includeManagerReview: Boolean(r.include_manager_review),
        includeHrReview: Boolean(r.include_hr_review),
        kraWeightageSnapshot: Number(r.kra_weightage_snapshot),
        competencyWeightageSnapshot: Number(r.competency_weightage_snapshot),
        status: r.status,
        kraScore: r.kra_score !== null ? Number(r.kra_score) : null,
        competencyScore:
          r.competency_score !== null ? Number(r.competency_score) : null,
        finalScore: r.final_score !== null ? Number(r.final_score) : null,
        finalRatingBand: r.final_rating_band ?? null,
        employeeRemarks: r.employee_remarks ?? null,
        managerRemarks: r.manager_remarks ?? null,
        hrRemarks: r.hr_remarks ?? null,
        selfSubmittedAt: r.self_submitted_at,
        managerReviewedAt: r.manager_reviewed_at,
        hrApprovedAt: r.hr_approved_at,
        acknowledgedAt: r.acknowledged_at,
        completedAt: r.completed_at,
        kraItems: allItems.filter((i) => i.itemType === 'KRA'),
        competencyItems: allItems.filter((i) => i.itemType === 'COMPETENCY'),
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        permissions: actor ? getEmployeeAppraisalPermissions(actor, r) : undefined,
      };
    });
  }

  async listAppraisals(
    actor: PerformanceActor,
    filters: { cycleId?: string; status?: string; search?: string },
  ) {
    const conditions: string[] = [];
    const params: any[] = [];

    if (actor.roleCode === 'EMPLOYEE' || actor.roleCode === 'INTERVIEWER') {
      params.push(actor.employeeId);
      conditions.push(
        `(ea.employee_id = $${params.length} OR ea.reviewer_id = $${params.length})`,
      );
    } else if (actor.roleCode === 'DEPT_MANAGER') {
      params.push(actor.departmentId);
      const deptParam = `$${params.length}`;
      params.push(actor.employeeId);
      const empParam = `$${params.length}`;
      conditions.push(
        `(emp.department_id = ${deptParam} OR ea.reviewer_id = ${empParam} OR ea.employee_id = ${empParam})`,
      );
    }

    if (filters.cycleId) {
      const cid = assertPositiveInt(filters.cycleId, 'cycleId');
      params.push(cid);
      conditions.push(`ea.cycle_id = $${params.length}`);
    }

    if (filters.status) {
      const s = filters.status.trim().toUpperCase() as EmployeeAppraisalStatus;
      if (!ALLOWED_APPRAISAL_STATUSES.includes(s)) {
        throw new BadRequestException(
          `status must be one of: ${ALLOWED_APPRAISAL_STATUSES.join(', ')}`,
        );
      }
      params.push(s);
      conditions.push(`ea.status = $${params.length}`);
    }

    if (filters.search && filters.search.trim() !== '') {
      params.push(`%${filters.search.trim()}%`);
      conditions.push(
        `(
          ea.appraisal_code ILIKE $${params.length}
          OR ac.cycle_name ILIKE $${params.length}
          OR emp.full_name ILIKE $${params.length}
          OR emp.employee_code ILIKE $${params.length}
        )`,
      );
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    return this.fetchAppraisals(whereClause, params, undefined, actor);
  }

  async getMyAppraisals(actor: PerformanceActor) {
    return this.fetchAppraisals(
      `WHERE ea.employee_id = $1`,
      [actor.employeeId],
      undefined,
      actor,
    );
  }

  async getAppraisalById(actor: PerformanceActor, id: number) {
    const appraisalId = assertPositiveInt(id, 'appraisalId');
    const rows = await this.fetchAppraisals(
      `WHERE ea.id = $1`,
      [appraisalId],
      undefined,
      actor,
    );
    const appraisal = rows[0];
    if (!appraisal) {
      throw new NotFoundException(`Employee appraisal #${appraisalId} not found`);
    }

    const perms = getEmployeeAppraisalPermissions(actor, appraisal);
    if (
      !perms.isHrOrAdmin &&
      !perms.isEmployeeSelf &&
      !perms.isAssignedReviewer &&
      !perms.isDeptManager
    ) {
      throw new ForbiddenException(
        'You do not have permission to view this appraisal',
      );
    }
    return appraisal;
  }

  async submitSelfReview(
    actor: PerformanceActor,
    id: number,
    payload: SubmitReviewPayload,
  ) {
    const appraisalId = assertPositiveInt(id, 'appraisalId');

    return this.db.withTransaction(async (client) => {
      const lockRes = await client.query(
        `SELECT
           ea.*,
           emp.department_id AS employee_department_id,
           emp.role_code AS employee_role_code,
           rs.min_value AS scale_min,
           rs.max_value AS scale_max,
           atpl.include_self_review,
           atpl.include_manager_review,
           atpl.include_hr_review
         FROM employee_appraisals ea
         JOIN employees emp ON emp.id = ea.employee_id
         JOIN appraisal_templates atpl ON atpl.id = ea.appraisal_template_id
         JOIN rating_scales rs ON rs.id = atpl.rating_scale_id
         WHERE ea.id = $1
         FOR UPDATE OF ea`,
        [appraisalId],
      );
      const appraisal = lockRes.rows[0];
      if (!appraisal) {
        throw new NotFoundException(`Employee appraisal #${appraisalId} not found`);
      }

      const perms = getEmployeeAppraisalPermissions(actor, appraisal);
      if (!perms.isEmployeeSelf) {
        throw new ForbiddenException(
          'Only the appraised employee can update or submit their self-review',
        );
      }
      if (!perms.canEditSelfReview) {
        throw new ConflictException(
          `Self-review cannot be edited in status ${appraisal.status}`,
        );
      }

      const scaleMin = Number(appraisal.scale_min);
      const scaleMax = Number(appraisal.scale_max);

      if (Array.isArray(payload?.ratingItems)) {
        const itemTypesRes = await client.query(
          `SELECT id, item_type FROM appraisal_rating_items WHERE appraisal_id = $1`,
          [appraisalId],
        );
        const itemTypeById = new Map<number, string>(
          itemTypesRes.rows.map((r) => [Number(r.id), String(r.item_type)]),
        );

        for (const item of payload.ratingItems) {
          if (
            (item as any)?.managerRating !== undefined ||
            (item as any)?.managerComments !== undefined
          ) {
            throw new ForbiddenException(
              'Manager evaluation fields cannot be modified in self-review',
            );
          }
          const itemId = assertPositiveInt(item?.id, 'ratingItemId');
          const itemType = itemTypeById.get(itemId);
          if (itemType === 'KRA' && item.actualAchievement !== undefined) {
            throw new ForbiddenException(
              'KRA achievements are pulled read-only from KRA Assignments and cannot be edited here',
            );
          }
          let ratingVal: number | null = null;
          if (item.rating !== undefined && item.rating !== null) {
            const parsed = Number(item.rating);
            if (!Number.isFinite(parsed) || parsed < scaleMin || parsed > scaleMax) {
              throw new BadRequestException(
                `Self rating must be between ${scaleMin} and ${scaleMax}`,
              );
            }
            ratingVal = roundWeightage(parsed);
          }

          await client.query(
            `UPDATE appraisal_rating_items
             SET actual_achievement = COALESCE($1, actual_achievement),
                 self_rating = COALESCE($2, self_rating),
                 self_comments = COALESCE($3, self_comments),
                 updated_at = NOW()
             WHERE id = $4 AND appraisal_id = $5`,
            [
              itemType !== 'KRA' && item.actualAchievement !== undefined
                ? item.actualAchievement?.trim() || null
                : null,
              ratingVal,
              item.comments !== undefined ? item.comments?.trim() || null : null,
              itemId,
              appraisalId,
            ],
          );
        }
      }

      let nextStatus = appraisal.status as EmployeeAppraisalStatus;
      if (payload?.submit) {
        const missingRatingsRes = await client.query(
          `SELECT COUNT(*)::int AS c
           FROM appraisal_rating_items
           WHERE appraisal_id = $1 AND self_rating IS NULL`,
          [appraisalId],
        );
        if (Number(missingRatingsRes.rows[0]?.c ?? 0) > 0) {
          throw new BadRequestException(
            'Please provide a self-rating for every KRA and competency before submitting.',
          );
        }

        // Snapshot latest KRA assignment progress into actual_achievement upon submit
        const kraItemsRes = await client.query(
          `SELECT
             ari.id,
             kat.status AS kra_task_status,
             kat.progress_percent AS kra_task_progress_percent,
             kat.self_comments AS kra_task_self_comments
           FROM appraisal_rating_items ari
           JOIN kra_assignment_tasks kat ON kat.id = ari.source_kra_task_id
           WHERE ari.appraisal_id = $1 AND ari.item_type = 'KRA'`,
          [appraisalId],
        );
        for (const kraRow of kraItemsRes.rows) {
          await client.query(
            `UPDATE appraisal_rating_items
             SET actual_achievement = $1, updated_at = NOW()
             WHERE id = $2`,
            [
              formatKraProgressSummary(
                kraRow.kra_task_status,
                kraRow.kra_task_progress_percent,
                kraRow.kra_task_self_comments,
              ),
              kraRow.id,
            ],
          );
        }

        if (appraisal.include_manager_review) {
          nextStatus = 'SELF_SUBMITTED';
        } else if (appraisal.include_hr_review) {
          const skipSelfHrApproval =
            appraisal.employee_role_code === 'HR_ADMIN' &&
            !(await this.hasAnotherActiveHrApprover(
              client,
              Number(appraisal.employee_id),
            ));
          nextStatus = skipSelfHrApproval ? 'HR_APPROVED' : 'MANAGER_REVIEWED';
        } else {
          nextStatus = 'HR_APPROVED';
        }

        await this.syncLinkedKraAssignmentStatus(
          client,
          appraisal.kra_assignment_id,
          'LOCKED',
        );
      }

      await client.query(
        `UPDATE employee_appraisals
         SET status = $1::varchar,
             employee_remarks = COALESCE($2, employee_remarks),
             self_submitted_at = CASE
               WHEN $1::varchar IN ('SELF_SUBMITTED', 'MANAGER_REVIEWED', 'HR_APPROVED') THEN COALESCE(self_submitted_at, NOW())
               ELSE self_submitted_at
             END,
             hr_approved_at = CASE
               WHEN $1::varchar = 'HR_APPROVED' THEN COALESCE(hr_approved_at, NOW())
               ELSE hr_approved_at
             END,
             updated_at = NOW()
         WHERE id = $3`,
        [nextStatus, payload?.remarks?.trim() || null, appraisalId],
      );

      const rows = await this.fetchAppraisals(
        `WHERE ea.id = $1`,
        [appraisalId],
        client,
        actor,
      );
      return rows[0];
    });
  }

  async submitManagerReview(
    actor: PerformanceActor,
    id: number,
    payload: SubmitReviewPayload,
  ) {
    const appraisalId = assertPositiveInt(id, 'appraisalId');

    return this.db.withTransaction(async (client) => {
      const lockRes = await client.query(
        `SELECT
           ea.*,
           emp.department_id AS employee_department_id,
           emp.role_code AS employee_role_code,
           rs.min_value AS scale_min,
           rs.max_value AS scale_max,
           atpl.include_self_review,
           atpl.include_manager_review,
           atpl.include_hr_review
         FROM employee_appraisals ea
         JOIN employees emp ON emp.id = ea.employee_id
         JOIN appraisal_templates atpl ON atpl.id = ea.appraisal_template_id
         JOIN rating_scales rs ON rs.id = atpl.rating_scale_id
         WHERE ea.id = $1
         FOR UPDATE OF ea`,
        [appraisalId],
      );
      const appraisal = lockRes.rows[0];
      if (!appraisal) {
        throw new NotFoundException(`Employee appraisal #${appraisalId} not found`);
      }

      const perms = getEmployeeAppraisalPermissions(actor, appraisal);
      if (
        perms.isEmployeeSelf ||
        (!perms.isAssignedReviewer &&
          !perms.isDeptManager &&
          !(perms.isHrOrAdmin && appraisal.reviewer_id === null))
      ) {
        throw new ForbiddenException(
          'Only the assigned reviewer or department manager can submit manager review',
        );
      }

      if (!perms.canEditManagerReview) {
        throw new ConflictException(
          `Manager review cannot be submitted while appraisal is in status ${appraisal.status}`,
        );
      }

      const scaleMin = Number(appraisal.scale_min);
      const scaleMax = Number(appraisal.scale_max);

      if (Array.isArray(payload?.ratingItems)) {
        for (const item of payload.ratingItems) {
          if (
            item?.actualAchievement !== undefined ||
            (item as any)?.selfRating !== undefined ||
            (item as any)?.selfComments !== undefined
          ) {
            throw new ForbiddenException(
              'Employee self-review fields cannot be modified in manager review',
            );
          }
          const itemId = assertPositiveInt(item?.id, 'ratingItemId');
          let ratingVal: number | null = null;
          if (item.rating !== undefined && item.rating !== null) {
            const parsed = Number(item.rating);
            if (!Number.isFinite(parsed) || parsed < scaleMin || parsed > scaleMax) {
              throw new BadRequestException(
                `Manager rating must be between ${scaleMin} and ${scaleMax}`,
              );
            }
            ratingVal = roundWeightage(parsed);
          }

          await client.query(
            `UPDATE appraisal_rating_items
             SET manager_rating = COALESCE($1, manager_rating),
                 manager_comments = COALESCE($2, manager_comments),
                 weighted_points = CASE
                   WHEN COALESCE($1, manager_rating) IS NOT NULL
                   THEN ROUND((COALESCE($1, manager_rating) * (weightage / 100.0))::numeric, 2)
                   ELSE weighted_points
                 END,
                 updated_at = NOW()
             WHERE id = $3 AND appraisal_id = $4`,
            [
              ratingVal,
              item.comments !== undefined ? item.comments?.trim() || null : null,
              itemId,
              appraisalId,
            ],
          );
        }
      }

      const allItemsRes = await client.query(
        `SELECT item_type, weightage, manager_rating
         FROM appraisal_rating_items
         WHERE appraisal_id = $1`,
        [appraisalId],
      );

      const kraItems = allItemsRes.rows.filter((i) => i.item_type === 'KRA');
      const compItems = allItemsRes.rows.filter(
        (i) => i.item_type === 'COMPETENCY',
      );

      const hasKraScore = kraItems.some((i) => i.manager_rating !== null);
      const kraScore = hasKraScore
        ? roundWeightage(
            kraItems.reduce(
              (s, i) =>
                s + (Number(i.manager_rating ?? 0) * Number(i.weightage)) / 100,
              0,
            ),
          )
        : null;

      const hasCompScore = compItems.some((i) => i.manager_rating !== null);
      const compScore = hasCompScore
        ? roundWeightage(
            compItems.reduce(
              (s, i) =>
                s + (Number(i.manager_rating ?? 0) * Number(i.weightage)) / 100,
              0,
            ),
          )
        : null;

      const kraWeight = Number(appraisal.kra_weightage_snapshot);
      const compWeight = Number(appraisal.competency_weightage_snapshot);
      const finalScore =
        (kraWeight === 0 || kraScore !== null) &&
        (compWeight === 0 || compScore !== null)
          ? roundWeightage(
              ((kraScore ?? 0) * kraWeight) / 100 +
                ((compScore ?? 0) * compWeight) / 100,
            )
          : null;

      const finalBand =
        finalScore !== null ? resolveRatingBand(finalScore, scaleMax) : null;

      let nextStatus = appraisal.status as EmployeeAppraisalStatus;
      if (payload?.submit) {
        if (allItemsRes.rows.some((i) => i.manager_rating === null)) {
          throw new BadRequestException(
            'Please provide manager ratings for all KRAs and competencies before submitting.',
          );
        }
        if (appraisal.include_hr_review) {
          const skipSelfHrApproval =
            appraisal.employee_role_code === 'HR_ADMIN' &&
            !(await this.hasAnotherActiveHrApprover(
              client,
              Number(appraisal.employee_id),
            ));
          nextStatus = skipSelfHrApproval ? 'HR_APPROVED' : 'MANAGER_REVIEWED';
        } else {
          nextStatus = 'HR_APPROVED';
        }
      }

      await client.query(
        `UPDATE employee_appraisals
         SET status = $1::varchar,
             kra_score = $2,
             competency_score = $3,
             final_score = $4,
             final_rating_band = $5,
             manager_remarks = COALESCE($6, manager_remarks),
             manager_reviewed_at = CASE
               WHEN $1::varchar IN ('MANAGER_REVIEWED', 'HR_APPROVED') THEN COALESCE(manager_reviewed_at, NOW())
               ELSE manager_reviewed_at
             END,
             hr_approved_at = CASE
               WHEN $1::varchar = 'HR_APPROVED' THEN COALESCE(hr_approved_at, NOW())
               ELSE hr_approved_at
             END,
             updated_at = NOW()
         WHERE id = $7`,
        [
          nextStatus,
          kraScore,
          compScore,
          finalScore,
          finalBand,
          payload?.remarks?.trim() || null,
          appraisalId,
        ],
      );

      const rows = await this.fetchAppraisals(
        `WHERE ea.id = $1`,
        [appraisalId],
        client,
        actor,
      );
      return rows[0];
    });
  }

  async hrApproveAppraisal(
    actor: PerformanceActor,
    id: number,
    payload: HrApproveAppraisalPayload,
  ) {
    const appraisalId = assertPositiveInt(id, 'appraisalId');

    return this.db.withTransaction(async (client) => {
      const lockRes = await client.query(
        `SELECT
           ea.*,
           emp.department_id AS employee_department_id,
           atpl.include_self_review,
           atpl.include_manager_review,
           atpl.include_hr_review
         FROM employee_appraisals ea
         JOIN employees emp ON emp.id = ea.employee_id
         JOIN appraisal_templates atpl ON atpl.id = ea.appraisal_template_id
         WHERE ea.id = $1
         FOR UPDATE OF ea`,
        [appraisalId],
      );
      const appraisal = lockRes.rows[0];
      if (!appraisal) {
        throw new NotFoundException(`Employee appraisal #${appraisalId} not found`);
      }

      const perms = getEmployeeAppraisalPermissions(actor, appraisal);
      if (!perms.isHrOrAdmin) {
        throw new ForbiddenException(
          'Only HR Admin or Admin can approve appraisals',
        );
      }
      if (perms.isEmployeeSelf) {
        throw new ForbiddenException(
          'You cannot approve your own appraisal',
        );
      }
      if (!perms.canHrApprove) {
        throw new ConflictException(
          `Appraisal ${appraisal.appraisal_code} cannot be HR-approved in status ${appraisal.status}`,
        );
      }

      const nextStatus: EmployeeAppraisalStatus = payload?.completeImmediately
        ? 'COMPLETED'
        : 'HR_APPROVED';

      await client.query(
        `UPDATE employee_appraisals
         SET status = $1::varchar,
             hr_remarks = COALESCE($2, hr_remarks),
             hr_approved_at = COALESCE(hr_approved_at, NOW()),
             completed_at = CASE
               WHEN $1::varchar = 'COMPLETED' THEN COALESCE(completed_at, NOW())
               ELSE completed_at
             END,
             updated_at = NOW()
         WHERE id = $3`,
        [
          nextStatus,
          payload?.hrRemarks?.trim() || null,
          appraisalId,
        ],
      );

      if (nextStatus === 'COMPLETED') {
        await this.syncLinkedKraAssignmentStatus(
          client,
          appraisal.kra_assignment_id,
          'COMPLETED',
        );
      }

      const rows = await this.fetchAppraisals(
        `WHERE ea.id = $1`,
        [appraisalId],
        client,
        actor,
      );
      return rows[0];
    });
  }

  async assignReviewer(
    actor: PerformanceActor,
    id: number,
    payload: AssignAppraisalReviewerPayload,
  ) {
    const appraisalId = assertPositiveInt(id, 'appraisalId');

    return this.db.withTransaction(async (client) => {
      const lockRes = await client.query(
        `SELECT
           ea.*,
           emp.department_id AS employee_department_id,
           atpl.include_self_review,
           atpl.include_manager_review,
           atpl.include_hr_review
         FROM employee_appraisals ea
         JOIN employees emp ON emp.id = ea.employee_id
         JOIN appraisal_templates atpl ON atpl.id = ea.appraisal_template_id
         WHERE ea.id = $1
         FOR UPDATE OF ea`,
        [appraisalId],
      );
      const appraisal = lockRes.rows[0];
      if (!appraisal) {
        throw new NotFoundException(`Employee appraisal #${appraisalId} not found`);
      }

      const perms = getEmployeeAppraisalPermissions(actor, appraisal);
      if (!perms.isHrOrAdmin) {
        throw new ForbiddenException(
          'Only HR Admin or Admin can assign an appraisal reviewer',
        );
      }

      if (
        appraisal.status !== 'DRAFT' &&
        appraisal.status !== 'PENDING_SELF' &&
        appraisal.status !== 'SELF_SUBMITTED'
      ) {
        throw new ConflictException(
          `Reviewer cannot be changed after manager review in status ${appraisal.status}`,
        );
      }

      let nextReviewerId: number | null = null;
      if (
        payload?.reviewerId !== undefined &&
        payload?.reviewerId !== null &&
        (payload.reviewerId as unknown) !== ''
      ) {
        nextReviewerId = assertPositiveInt(payload.reviewerId, 'reviewerId');
        if (nextReviewerId === Number(appraisal.employee_id)) {
          throw new BadRequestException(
            'An employee cannot be assigned as their own reviewer',
          );
        }
        const revRes = await client.query(
          `SELECT id, is_active, status FROM employees WHERE id = $1`,
          [nextReviewerId],
        );
        const rev = revRes.rows[0];
        if (!rev || !rev.is_active || rev.status === 'INACTIVE') {
          throw new BadRequestException(
            `Reviewer employee #${nextReviewerId} not found or inactive`,
          );
        }
      }

      await client.query(
        `UPDATE employee_appraisals
         SET reviewer_id = $1, updated_at = NOW()
         WHERE id = $2`,
        [nextReviewerId, appraisalId],
      );

      const rows = await this.fetchAppraisals(
        `WHERE ea.id = $1`,
        [appraisalId],
        client,
        actor,
      );
      return rows[0];
    });
  }

  async acknowledgeAppraisal(actor: PerformanceActor, id: number) {
    const appraisalId = assertPositiveInt(id, 'appraisalId');

    return this.db.withTransaction(async (client) => {
      const lockRes = await client.query(
        `SELECT
           ea.*,
           emp.department_id AS employee_department_id,
           atpl.include_self_review,
           atpl.include_manager_review,
           atpl.include_hr_review
         FROM employee_appraisals ea
         JOIN employees emp ON emp.id = ea.employee_id
         JOIN appraisal_templates atpl ON atpl.id = ea.appraisal_template_id
         WHERE ea.id = $1
         FOR UPDATE OF ea`,
        [appraisalId],
      );
      const appraisal = lockRes.rows[0];
      if (!appraisal) {
        throw new NotFoundException(`Employee appraisal #${appraisalId} not found`);
      }

      const perms = getEmployeeAppraisalPermissions(actor, appraisal);
      if (!perms.isEmployeeSelf) {
        throw new ForbiddenException(
          'Only the appraised employee can acknowledge this appraisal',
        );
      }
      if (!perms.canAcknowledge) {
        throw new ConflictException(
          `Appraisal must be HR_APPROVED before acknowledgment (current: ${appraisal.status})`,
        );
      }

      await client.query(
        `UPDATE employee_appraisals
         SET status = 'COMPLETED',
             acknowledged_at = NOW(),
             completed_at = COALESCE(completed_at, NOW()),
             updated_at = NOW()
         WHERE id = $1`,
        [appraisalId],
      );

      await this.syncLinkedKraAssignmentStatus(
        client,
        appraisal.kra_assignment_id,
        'COMPLETED',
      );

      const rows = await this.fetchAppraisals(
        `WHERE ea.id = $1`,
        [appraisalId],
        client,
        actor,
      );
      return rows[0];
    });
  }
}
