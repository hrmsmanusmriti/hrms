import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { KraTemplatesService } from '../kra-templates/kra-templates.service';
import { PerformanceActor } from '../performance.types';
import { assertPositiveInt } from '../performance.utils';

@Injectable()
export class PerformanceOverviewService {
  constructor(
    private readonly db: DatabaseService,
    private readonly kraTemplatesService: KraTemplatesService,
  ) {}

  async listRatingScales() {
    const res = await this.db.query(
      `SELECT * FROM rating_scales ORDER BY is_default DESC, id ASC`,
    );
    return res.rows.map((r) => ({
      id: Number(r.id),
      scaleCode: r.scale_code,
      name: r.name,
      minValue: Number(r.min_value),
      maxValue: Number(r.max_value),
      labels: Array.isArray(r.labels) ? r.labels : [],
      isDefault: Boolean(r.is_default),
    }));
  }

  async listDepartmentsAndDesignations() {
    const [deptRes, desigRes] = await Promise.all([
      this.db.query(
        `SELECT id, dept_code, name FROM departments WHERE is_active = TRUE ORDER BY name ASC`,
      ),
      this.db.query(
        `SELECT id, code, title, level_rank FROM designations WHERE is_active = TRUE ORDER BY level_rank ASC, title ASC`,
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
    };
  }

  async listAssignableEmployees(
    actor: PerformanceActor,
    filters: { departmentId?: string; roleCode?: string; search?: string },
  ) {
    const conditions: string[] = [
      `e.is_active = TRUE`,
      `e.status <> 'INACTIVE'`,
    ];
    const params: any[] = [];

    if (actor.roleCode === 'DEPT_MANAGER') {
      params.push(actor.departmentId);
      conditions.push(`e.department_id = $${params.length}`);
    } else if (filters.departmentId) {
      const deptId = assertPositiveInt(filters.departmentId, 'departmentId');
      params.push(deptId);
      conditions.push(`e.department_id = $${params.length}`);
    }

    if (filters.roleCode) {
      params.push(filters.roleCode.trim().toUpperCase());
      conditions.push(`e.role_code = $${params.length}`);
    }

    if (filters.search && filters.search.trim() !== '') {
      params.push(`%${filters.search.trim()}%`);
      conditions.push(
        `(e.full_name ILIKE $${params.length} OR e.email ILIKE $${params.length} OR e.employee_code ILIKE $${params.length})`,
      );
    }

    const res = await this.db.query(
      `SELECT
         e.id,
         e.employee_code,
         e.full_name,
         e.email,
         e.role_code,
         e.status,
         e.department_id,
         d.name AS department_name,
         e.designation_id,
         des.title AS designation_title,
         e.reporting_manager_id,
         mgr.full_name AS reporting_manager_name
       FROM employees e
       JOIN departments d ON d.id = e.department_id
       JOIN designations des ON des.id = e.designation_id
       LEFT JOIN employees mgr ON mgr.id = e.reporting_manager_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY e.full_name ASC`,
      params,
    );

    return res.rows.map((r) => ({
      id: Number(r.id),
      employeeCode: r.employee_code,
      fullName: r.full_name,
      email: r.email,
      roleCode: r.role_code,
      status: r.status,
      departmentId: Number(r.department_id),
      departmentName: r.department_name,
      designationId: Number(r.designation_id),
      designationTitle: r.designation_title,
      reportingManagerId: r.reporting_manager_id
        ? Number(r.reporting_manager_id)
        : null,
      reportingManagerName: r.reporting_manager_name ?? null,
    }));
  }

  async getDashboardOverview() {
    const templates = await this.kraTemplatesService.listTemplates({});
    const total = templates.length;
    const predefined = templates.filter((t) => t.predefined).length;
    const custom = total - predefined;
    const totalKras = templates.reduce((sum, t) => sum + t.kras.length, 0);
    const balanced = templates.filter((t) => t.isBalanced).length;
    const departments = [...new Set(templates.map((t) => t.role || t.department))]
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));

    const recentTemplates = [...templates]
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      )
      .slice(0, 6);

    const [
      assignmentSummaryRes,
      recentAssignmentsRes,
      appraisalSummaryRes,
      recentCyclesRes,
    ] = await Promise.all([
      this.db.query(`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE status = 'ASSIGNED')::int AS assigned,
          COUNT(*) FILTER (WHERE status = 'ACKNOWLEDGED')::int AS acknowledged,
          COUNT(*) FILTER (WHERE status = 'IN_PROGRESS')::int AS in_progress,
          COUNT(*) FILTER (WHERE status = 'SUBMITTED')::int AS submitted,
          COUNT(*) FILTER (WHERE status = 'REVIEWED')::int AS reviewed,
          COUNT(*) FILTER (WHERE status = 'COMPLETED')::int AS completed,
          COUNT(*) FILTER (WHERE status = 'LOCKED')::int AS locked,
          COUNT(*) FILTER (WHERE status = 'CANCELLED')::int AS cancelled,
          COALESCE(
            ROUND(AVG(overall_progress) FILTER (WHERE status <> 'CANCELLED'), 2),
            0
          )::float8 AS average_progress
        FROM kra_assignments
      `),
      this.db.query(`
        SELECT
          ka.id,
          ka.assignment_code,
          ka.template_id,
          ka.template_name_snapshot,
          ka.department_snapshot,
          ka.employee_id,
          emp.full_name AS employee_name,
          emp.employee_code,
          ka.review_cycle,
          ka.due_date,
          ka.status,
          ka.overall_progress,
          ka.weighted_score,
          ka.updated_at
        FROM kra_assignments ka
        JOIN employees emp ON emp.id = ka.employee_id
        ORDER BY ka.updated_at DESC, ka.id DESC
        LIMIT 6
      `),
      this.db.query(`
        SELECT
          (SELECT COUNT(*)::int FROM appraisal_templates WHERE is_active = TRUE) AS appraisal_templates_count,
          (SELECT COUNT(*)::int FROM appraisal_cycles WHERE status = 'ACTIVE') AS active_cycles_count,
          COUNT(*)::int AS total_appraisals,
          COUNT(*) FILTER (WHERE status = 'PENDING_SELF')::int AS pending_self,
          COUNT(*) FILTER (WHERE status = 'SELF_SUBMITTED')::int AS self_submitted,
          COUNT(*) FILTER (WHERE status = 'MANAGER_REVIEWED')::int AS manager_reviewed,
          COUNT(*) FILTER (WHERE status = 'HR_APPROVED')::int AS hr_approved,
          COUNT(*) FILTER (WHERE status = 'COMPLETED')::int AS completed,
          ROUND(AVG(final_score) FILTER (WHERE final_score IS NOT NULL), 2)::float8 AS avg_final_score
        FROM employee_appraisals
      `),
      this.db.query(`
        SELECT
          ac.*,
          atpl.name AS appraisal_template_name,
          COUNT(ea.id)::int AS appraisal_count,
          COUNT(ea.id) FILTER (WHERE ea.status = 'COMPLETED')::int AS completed_count
        FROM appraisal_cycles ac
        JOIN appraisal_templates atpl ON atpl.id = ac.appraisal_template_id
        LEFT JOIN employee_appraisals ea ON ea.cycle_id = ac.id
        GROUP BY ac.id, atpl.name
        ORDER BY ac.created_at DESC
        LIMIT 5
      `),
    ]);

    const aStats = assignmentSummaryRes.rows[0] ?? {};
    const apStats = appraisalSummaryRes.rows[0] ?? {};

    return {
      stats: {
        total,
        predefined,
        custom,
        totalKras,
        balanced,
        departments: departments.length,
      },
      assignmentStats: {
        total: Number(aStats.total ?? 0),
        assigned: Number(aStats.assigned ?? 0),
        acknowledged: Number(aStats.acknowledged ?? 0),
        inProgress: Number(aStats.in_progress ?? 0),
        submitted: Number(aStats.submitted ?? 0),
        reviewed: Number(aStats.reviewed ?? 0),
        completed: Number(aStats.completed ?? 0),
        locked: Number(aStats.locked ?? 0),
        cancelled: Number(aStats.cancelled ?? 0),
        averageProgress: Number(aStats.average_progress ?? 0),
      },
      appraisalStats: {
        appraisalTemplatesCount: Number(apStats.appraisal_templates_count ?? 0),
        activeCyclesCount: Number(apStats.active_cycles_count ?? 0),
        totalAppraisals: Number(apStats.total_appraisals ?? 0),
        pendingSelf: Number(apStats.pending_self ?? 0),
        selfSubmitted: Number(apStats.self_submitted ?? 0),
        managerReviewed: Number(apStats.manager_reviewed ?? 0),
        hrApproved: Number(apStats.hr_approved ?? 0),
        completed: Number(apStats.completed ?? 0),
        avgFinalScore:
          apStats.avg_final_score !== null && apStats.avg_final_score !== undefined
            ? Number(apStats.avg_final_score)
            : null,
      },
      departments,
      recentTemplates,
      recentAssignments: recentAssignmentsRes.rows.map((r) => ({
        id: Number(r.id),
        assignmentCode: r.assignment_code,
        templateId: r.template_id ? Number(r.template_id) : null,
        templateName: r.template_name_snapshot,
        department: r.department_snapshot,
        employeeId: Number(r.employee_id),
        employeeName: r.employee_name,
        employeeCode: r.employee_code,
        reviewCycle: r.review_cycle,
        dueDate: r.due_date,
        status: r.status,
        overallProgress: Number(r.overall_progress),
        weightedScore:
          r.weighted_score !== null ? Number(r.weighted_score) : null,
        updatedAt: r.updated_at,
      })),
      recentCycles: recentCyclesRes.rows.map((c) => ({
        id: Number(c.id),
        cycleCode: c.cycle_code,
        cycleName: c.cycle_name,
        appraisalTemplateId: Number(c.appraisal_template_id),
        appraisalTemplateName: c.appraisal_template_name,
        kraPeriodStart: c.kra_period_start,
        kraPeriodEnd: c.kra_period_end,
        status: c.status,
        appraisalCount: Number(c.appraisal_count ?? 0),
        completedCount: Number(c.completed_count ?? 0),
      })),
    };
  }
}
