import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { PoolClient } from 'pg';
import { DatabaseService } from '../database/database.service';
import { parseStrictIsoDate } from '../common/recruitment.constants';
import {
  ALLOWED_ASSIGNMENT_STATUSES,
  ALLOWED_TASK_STATUSES,
  ASSIGNMENT_STATUS_TRANSITIONS,
  AssignmentStatus,
  formatRoleLabel,
  PREDEFINED_KRA_TEMPLATES,
  roundWeightage,
  SYSTEM_ROLE_CODES,
  SystemRoleCode,
  TARGET_WEIGHTAGE,
  TaskStatus,
} from '../common/performance.constants';

export interface PerformanceActor {
  employeeId: number;
  email: string;
  roleCode: string;
  departmentId: number;
  actorType: string;
}

export interface KraItemInput {
  itemCode?: string;
  title: string;
  description?: string;
  weightage: number;
}

export interface SaveTemplatePayload {
  name: string;
  roleCode: string;
  description?: string;
  kras: KraItemInput[];
}

export interface CreateAssignmentPayload {
  templateId: number;
  employeeId?: number;
  employeeIds?: number[];
  reviewerEmployeeId?: number | null;
  reviewCycle: string;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  hrRemarks?: string;
}

export interface UpdateTaskProgressPayload {
  progressPercent?: number;
  status?: string;
  selfRating?: number | null;
  selfComments?: string | null;
  managerRating?: number | null;
  managerComments?: string | null;
}

export interface UpdateAssignmentStatusPayload {
  status: string;
  employeeRemarks?: string;
  managerRemarks?: string;
  hrRemarks?: string;
}

@Injectable()
export class PerformanceService implements OnModuleInit {
  private readonly logger = new Logger(PerformanceService.name);

  constructor(private readonly db: DatabaseService) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.ensureSchemaAndSeedTemplates();
    } catch (err) {
      this.logger.warn(
        `Performance schema initialization skipped/deferred: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  // Ensure performance tables exist and seed predefined KRA templates
  async ensureSchemaAndSeedTemplates(): Promise<void> {
    await this.db.withTransaction(async (client) => {
      await client.query(`
        CREATE TABLE IF NOT EXISTS public.kra_templates (
          id BIGSERIAL PRIMARY KEY,
          template_code VARCHAR(50) NOT NULL UNIQUE,
          name VARCHAR(80) NOT NULL,
          role_code VARCHAR(30) NOT NULL,
          department VARCHAR(60),
          description VARCHAR(300),
          is_predefined BOOLEAN NOT NULL DEFAULT FALSE,
          created_by_employee_id BIGINT REFERENCES public.employees(id),
          updated_by_employee_id BIGINT REFERENCES public.employees(id),
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE UNIQUE INDEX IF NOT EXISTS uq_kra_templates_name_lower
          ON public.kra_templates (LOWER(TRIM(name)));

        CREATE TABLE IF NOT EXISTS public.kra_template_items (
          id BIGSERIAL PRIMARY KEY,
          template_id BIGINT NOT NULL REFERENCES public.kra_templates(id) ON DELETE CASCADE,
          item_code VARCHAR(60) NOT NULL,
          title VARCHAR(100) NOT NULL,
          description VARCHAR(240),
          weightage NUMERIC(5,2) NOT NULL,
          sort_order INTEGER NOT NULL DEFAULT 1,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          CONSTRAINT kra_template_items_weightage_check CHECK (weightage > 0 AND weightage <= 100)
        );

        CREATE UNIQUE INDEX IF NOT EXISTS uq_kra_template_items_title_lower
          ON public.kra_template_items (template_id, LOWER(TRIM(title)));

        CREATE INDEX IF NOT EXISTS idx_kra_template_items_template_order
          ON public.kra_template_items (template_id, sort_order, id);

        CREATE TABLE IF NOT EXISTS public.kra_assignments (
          id BIGSERIAL PRIMARY KEY,
          assignment_code VARCHAR(40) NOT NULL UNIQUE,
          template_id BIGINT REFERENCES public.kra_templates(id) ON DELETE SET NULL,
          template_name_snapshot VARCHAR(80) NOT NULL,
          role_code_snapshot VARCHAR(30) NOT NULL,
          department_snapshot VARCHAR(60),
          employee_id BIGINT NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
          reviewer_employee_id BIGINT REFERENCES public.employees(id),
          assigned_by_employee_id BIGINT NOT NULL REFERENCES public.employees(id),
          review_cycle VARCHAR(60) NOT NULL,
          period_start DATE NOT NULL,
          period_end DATE NOT NULL,
          due_date DATE NOT NULL,
          status VARCHAR(25) NOT NULL DEFAULT 'ASSIGNED',
          overall_progress NUMERIC(5,2) NOT NULL DEFAULT 0,
          weighted_score NUMERIC(5,2),
          hr_remarks TEXT,
          manager_remarks TEXT,
          employee_remarks TEXT,
          submitted_at TIMESTAMPTZ,
          reviewed_at TIMESTAMPTZ,
          completed_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          CONSTRAINT kra_assignments_period_check CHECK (period_end >= period_start),
          CONSTRAINT kra_assignments_progress_check CHECK (overall_progress >= 0 AND overall_progress <= 100),
          CONSTRAINT kra_assignments_status_check CHECK (
            status IN ('ASSIGNED', 'IN_PROGRESS', 'SUBMITTED', 'REVIEWED', 'COMPLETED', 'CANCELLED')
          )
        );

        CREATE UNIQUE INDEX IF NOT EXISTS uq_kra_assignments_active_cycle
          ON public.kra_assignments (employee_id, template_id, LOWER(TRIM(review_cycle)))
          WHERE status <> 'CANCELLED' AND template_id IS NOT NULL;

        CREATE INDEX IF NOT EXISTS idx_kra_assignments_employee_status
          ON public.kra_assignments (employee_id, status);

        CREATE INDEX IF NOT EXISTS idx_kra_assignments_reviewer_status
          ON public.kra_assignments (reviewer_employee_id, status);

        CREATE TABLE IF NOT EXISTS public.kra_assignment_tasks (
          id BIGSERIAL PRIMARY KEY,
          assignment_id BIGINT NOT NULL REFERENCES public.kra_assignments(id) ON DELETE CASCADE,
          source_kra_item_id BIGINT REFERENCES public.kra_template_items(id) ON DELETE SET NULL,
          title VARCHAR(100) NOT NULL,
          description VARCHAR(240),
          weightage NUMERIC(5,2) NOT NULL,
          sort_order INTEGER NOT NULL DEFAULT 1,
          status VARCHAR(25) NOT NULL DEFAULT 'PENDING',
          progress_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
          self_rating NUMERIC(4,2),
          self_comments TEXT,
          manager_rating NUMERIC(4,2),
          manager_comments TEXT,
          completed_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          CONSTRAINT kra_assignment_tasks_weightage_check CHECK (weightage > 0 AND weightage <= 100),
          CONSTRAINT kra_assignment_tasks_progress_check CHECK (progress_percent >= 0 AND progress_percent <= 100),
          CONSTRAINT kra_assignment_tasks_self_rating_check CHECK (self_rating IS NULL OR (self_rating >= 0 AND self_rating <= 10)),
          CONSTRAINT kra_assignment_tasks_manager_rating_check CHECK (manager_rating IS NULL OR (manager_rating >= 0 AND manager_rating <= 10)),
          CONSTRAINT kra_assignment_tasks_status_check CHECK (
            status IN ('PENDING', 'IN_PROGRESS', 'COMPLETED')
          )
        );

        CREATE INDEX IF NOT EXISTS idx_kra_assignment_tasks_assignment
          ON public.kra_assignment_tasks (assignment_id, sort_order, id);
      `);

      // Idempotent migration from the old department-based schema. Existing
      // department values are preserved; role_code is backfilled without
      // deleting or rewriting any template or assignment records.
      await client.query(`
        ALTER TABLE public.kra_templates
          ADD COLUMN IF NOT EXISTS role_code VARCHAR(30);

        ALTER TABLE public.kra_templates
          ALTER COLUMN department DROP NOT NULL;

        UPDATE public.kra_templates
        SET role_code = CASE
          WHEN template_code = 'tpl_manager' THEN 'DEPT_MANAGER'
          WHEN template_code = 'tpl_hr_executive' THEN 'HR_ADMIN'
          WHEN template_code IN ('tpl_software_developer', 'tpl_general_employee') THEN 'EMPLOYEE'
          WHEN LOWER(TRIM(COALESCE(department, ''))) IN ('management', 'managers') THEN 'DEPT_MANAGER'
          WHEN LOWER(TRIM(COALESCE(department, ''))) IN ('human resources', 'hr') THEN 'HR_ADMIN'
          ELSE 'EMPLOYEE'
        END
        WHERE role_code IS NULL;

        ALTER TABLE public.kra_templates
          ALTER COLUMN role_code SET NOT NULL;

        UPDATE public.kra_templates
        SET description = REPLACE(description, 'department-agnostic', 'role-agnostic')
        WHERE template_code = 'tpl_general_employee'
          AND description LIKE '%department-agnostic%';

        CREATE INDEX IF NOT EXISTS idx_kra_templates_role_code
          ON public.kra_templates (role_code);

        ALTER TABLE public.kra_assignments
          ADD COLUMN IF NOT EXISTS role_code_snapshot VARCHAR(30);

        ALTER TABLE public.kra_assignments
          ALTER COLUMN department_snapshot DROP NOT NULL;

        UPDATE public.kra_assignments ka
        SET role_code_snapshot = COALESCE(
          (SELECT kt.role_code FROM public.kra_templates kt WHERE kt.id = ka.template_id),
          (SELECT e.role_code FROM public.employees e WHERE e.id = ka.employee_id),
          'EMPLOYEE'
        )
        WHERE ka.role_code_snapshot IS NULL;

        ALTER TABLE public.kra_assignments
          ALTER COLUMN role_code_snapshot SET NOT NULL;

        CREATE INDEX IF NOT EXISTS idx_kra_assignments_role_status
          ON public.kra_assignments (role_code_snapshot, status);
      `);

      for (const preset of PREDEFINED_KRA_TEMPLATES) {
        const insertedRes = await client.query(
          `INSERT INTO kra_templates (template_code, name, role_code, description, is_predefined)
           VALUES ($1, $2, $3, $4, TRUE)
           ON CONFLICT (template_code) DO NOTHING
           RETURNING id`,
          [preset.templateCode, preset.name, preset.roleCode, preset.description],
        );

        const templateId = insertedRes.rows[0]?.id;
        if (!templateId) {
          continue;
        }

        for (let i = 0; i < preset.kras.length; i += 1) {
          const item = preset.kras[i];
          await client.query(
            `INSERT INTO kra_template_items (template_id, item_code, title, description, weightage, sort_order)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [templateId, item.itemCode, item.title, item.description, item.weightage, i + 1],
          );
        }
      }
    });
  }

  private assertPositiveInt(raw: unknown, fieldName: string): number {
    const num = Number(raw);
    if (!Number.isInteger(num) || num <= 0) {
      throw new BadRequestException(`${fieldName} must be a positive integer`);
    }
    return num;
  }

  private validateTemplatePayload(payload: SaveTemplatePayload) {
    const name = String(payload?.name ?? '').trim();
    if (!name) {
      throw new BadRequestException('Template name is required.');
    }
    if (name.length > 80) {
      throw new BadRequestException('Template name must be 80 characters or fewer.');
    }

    const roleCode = String(payload?.roleCode ?? '')
      .trim()
      .toUpperCase();
    if (!roleCode) {
      throw new BadRequestException('Role is required.');
    }
    if (roleCode.length > 30) {
      throw new BadRequestException('Role must be 30 characters or fewer.');
    }
    if (!SYSTEM_ROLE_CODES.includes(roleCode as SystemRoleCode)) {
      throw new BadRequestException(
        `roleCode must be one of: ${SYSTEM_ROLE_CODES.join(', ')}`,
      );
    }

    const description = String(payload?.description ?? '').trim();
    if (description.length > 300) {
      throw new BadRequestException('Description must be 300 characters or fewer.');
    }

    if (!Array.isArray(payload?.kras) || payload.kras.length === 0) {
      throw new BadRequestException('Add at least one KRA task to this template.');
    }

    const seenTitles = new Set<string>();
    const normalizedKras: Array<{
      itemCode: string;
      title: string;
      description: string;
      weightage: number;
      sortOrder: number;
    }> = [];

    for (let index = 0; index < payload.kras.length; index += 1) {
      const rawKra = payload.kras[index];
      const title = String(rawKra?.title ?? '').trim();
      if (!title) {
        throw new BadRequestException(`KRA #${index + 1}: KRA name is required.`);
      }
      if (title.length > 100) {
        throw new BadRequestException(`KRA #${index + 1}: Keep the KRA name under 100 characters.`);
      }

      const titleKey = title.toLowerCase();
      if (seenTitles.has(titleKey)) {
        throw new BadRequestException('KRA names must be unique within a template.');
      }
      seenTitles.add(titleKey);

      const kraDesc = String(rawKra?.description ?? '').trim();
      if (kraDesc.length > 240) {
        throw new BadRequestException(`KRA #${index + 1}: Description must be 240 characters or fewer.`);
      }

      const weightageNum = Number(rawKra?.weightage);
      if (!Number.isFinite(weightageNum) || weightageNum <= 0 || weightageNum > 100) {
        throw new BadRequestException(
          `KRA "${title}": Weightage must be greater than 0 and up to 100.`,
        );
      }

      const roundedWeightage = roundWeightage(weightageNum);
      const itemCode =
        String(rawKra?.itemCode ?? '').trim() ||
        `kra_${titleKey.replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || index + 1}`;

      normalizedKras.push({
        itemCode,
        title,
        description: kraDesc,
        weightage: roundedWeightage,
        sortOrder: index + 1,
      });
    }

    const totalWeightage = roundWeightage(
      normalizedKras.reduce((sum, item) => sum + item.weightage, 0),
    );
    if (totalWeightage !== TARGET_WEIGHTAGE) {
      const diff = roundWeightage(TARGET_WEIGHTAGE - totalWeightage);
      const hint =
        diff > 0
          ? `Total weightage is ${totalWeightage}%. Add ${diff}% more to reach 100%.`
          : `Total weightage is ${totalWeightage}%. Reduce it by ${Math.abs(diff)}% to reach 100%.`;
      throw new BadRequestException(hint);
    }

    return {
      name,
      roleCode,
      description,
      kras: normalizedKras,
    };
  }

  private mapTemplateRows(templateRows: any[], itemRows: any[]) {
    const itemsByTemplateId = new Map<number, any[]>();
    for (const item of itemRows) {
      const tplId = Number(item.template_id);
      const bucket = itemsByTemplateId.get(tplId) ?? [];
      bucket.push({
        id: Number(item.id),
        itemCode: item.item_code,
        title: item.title,
        description: item.description ?? '',
        weightage: Number(item.weightage),
        sortOrder: Number(item.sort_order),
      });
      itemsByTemplateId.set(tplId, bucket);
    }

    return templateRows.map((row) => {
      const id = Number(row.id);
      const kras = itemsByTemplateId.get(id) ?? [];
      const totalWeightage = roundWeightage(
        kras.reduce((sum, kra) => sum + kra.weightage, 0),
      );
      const roleCode = String(row.role_code ?? '').trim();
      return {
        id,
        templateCode: row.template_code,
        name: row.name,
        roleCode,
        roleLabel: formatRoleLabel(roleCode),
        description: row.description ?? '',
        predefined: Boolean(row.is_predefined),
        totalWeightage,
        isBalanced: kras.length > 0 && totalWeightage === TARGET_WEIGHTAGE,
        kraCount: kras.length,
        createdByEmployeeId: row.created_by_employee_id
          ? Number(row.created_by_employee_id)
          : null,
        updatedByEmployeeId: row.updated_by_employee_id
          ? Number(row.updated_by_employee_id)
          : null,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        kras,
      };
    });
  }

  private async loadTemplateById(
    templateId: number,
    client?: PoolClient,
  ) {
    const tplRes = await this.db.query(
      `SELECT * FROM kra_templates WHERE id = $1`,
      [templateId],
      client,
    );
    const tplRow = tplRes.rows[0];
    if (!tplRow) {
      throw new NotFoundException(`KRA template #${templateId} not found`);
    }

    const itemsRes = await this.db.query(
      `SELECT *
       FROM kra_template_items
       WHERE template_id = $1
       ORDER BY sort_order ASC, id ASC`,
      [templateId],
      client,
    );

    return this.mapTemplateRows([tplRow], itemsRes.rows)[0];
  }

  private async replaceTemplateItems(
    client: PoolClient,
    templateId: number,
    kras: Array<{
      itemCode: string;
      title: string;
      description: string;
      weightage: number;
      sortOrder: number;
    }>,
  ) {
    await client.query(`DELETE FROM kra_template_items WHERE template_id = $1`, [
      templateId,
    ]);

    for (const kra of kras) {
      await client.query(
        `INSERT INTO kra_template_items (
           template_id, item_code, title, description, weightage, sort_order
         )
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          templateId,
          kra.itemCode,
          kra.title,
          kra.description,
          kra.weightage,
          kra.sortOrder,
        ],
      );
    }
  }

  // 1. Dashboard Overview

  async getDashboardOverview() {
    const templates = await this.listTemplates({});
    const total = templates.length;
    const predefined = templates.filter((t) => t.predefined).length;
    const custom = total - predefined;
    const totalKras = templates.reduce((sum, t) => sum + t.kras.length, 0);
    const balanced = templates.filter((t) => t.isBalanced).length;
    const roles = [
      ...new Map(
        templates
          .filter((t) => t.roleCode)
          .map((t) => [
            t.roleCode,
            { roleCode: t.roleCode, roleLabel: t.roleLabel },
          ]),
      ).values(),
    ].sort((a, b) => a.roleLabel.localeCompare(b.roleLabel));

    const recentTemplates = [...templates]
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      )
      .slice(0, 6);

    const assignmentSummaryRes = await this.db.query(`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE status = 'ASSIGNED')::int AS assigned,
        COUNT(*) FILTER (WHERE status = 'IN_PROGRESS')::int AS in_progress,
        COUNT(*) FILTER (WHERE status = 'SUBMITTED')::int AS submitted,
        COUNT(*) FILTER (WHERE status = 'REVIEWED')::int AS reviewed,
        COUNT(*) FILTER (WHERE status = 'COMPLETED')::int AS completed,
        COUNT(*) FILTER (WHERE status = 'CANCELLED')::int AS cancelled,
        COALESCE(
          ROUND(AVG(overall_progress) FILTER (WHERE status <> 'CANCELLED'), 2),
          0
        )::float8 AS average_progress
      FROM kra_assignments
    `);
    const aStats = assignmentSummaryRes.rows[0] ?? {};

    const recentAssignmentsRes = await this.db.query(`
      SELECT
        ka.id,
        ka.assignment_code,
        ka.template_id,
        ka.template_name_snapshot,
        ka.role_code_snapshot,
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
    `);

    return {
      stats: {
        total,
        predefined,
        custom,
        totalKras,
        balanced,
        roles: roles.length,
      },
      assignmentStats: {
        total: Number(aStats.total ?? 0),
        assigned: Number(aStats.assigned ?? 0),
        inProgress: Number(aStats.in_progress ?? 0),
        submitted: Number(aStats.submitted ?? 0),
        reviewed: Number(aStats.reviewed ?? 0),
        completed: Number(aStats.completed ?? 0),
        cancelled: Number(aStats.cancelled ?? 0),
        averageProgress: Number(aStats.average_progress ?? 0),
      },
      roles,
      recentTemplates,
      recentAssignments: recentAssignmentsRes.rows.map((r) => ({
        id: Number(r.id),
        assignmentCode: r.assignment_code,
        templateId: r.template_id ? Number(r.template_id) : null,
        templateName: r.template_name_snapshot,
        roleCode: r.role_code_snapshot,
        roleLabel: formatRoleLabel(r.role_code_snapshot),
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
    };
  }

  // 2. KRA Templates CRUD

  // Role directory derived from the existing employees model. The UI never
  // hardcodes role options; it consumes this endpoint.
  async listRoles(): Promise<
    Array<{ roleCode: string; roleLabel: string; employeeCount: number }>
  > {
    const res = await this.db.query(`
      SELECT
        role_code,
        COUNT(*) FILTER (
          WHERE is_active = TRUE AND status <> 'INACTIVE'
        )::int AS employee_count
      FROM employees
      WHERE role_code IS NOT NULL
      GROUP BY role_code
      ORDER BY role_code ASC
    `);

    if (res.rows.length === 0) {
      return SYSTEM_ROLE_CODES.map((roleCode) => ({
        roleCode,
        roleLabel: formatRoleLabel(roleCode),
        employeeCount: 0,
      }));
    }

    return res.rows.map((r) => ({
      roleCode: r.role_code,
      roleLabel: formatRoleLabel(r.role_code),
      employeeCount: Number(r.employee_count),
    }));
  }

  async listTemplates(filters: {
    search?: string;
    roleCode?: string;
    predefined?: string;
  }) {
    const conditions: string[] = [];
    const params: any[] = [];

    if (
      filters.roleCode !== undefined &&
      filters.roleCode.trim() !== '' &&
      filters.roleCode.trim().toLowerCase() !== 'all'
    ) {
      params.push(filters.roleCode.trim().toUpperCase());
      conditions.push(`LOWER(t.role_code) = LOWER($${params.length})`);
    }

    if (filters.predefined !== undefined && filters.predefined !== '') {
      const normalized = filters.predefined.trim().toLowerCase();
      if (normalized !== 'true' && normalized !== 'false') {
        throw new BadRequestException('predefined filter must be true or false');
      }
      params.push(normalized === 'true');
      conditions.push(`t.is_predefined = $${params.length}`);
    }

    if (filters.search !== undefined && filters.search.trim() !== '') {
      params.push(`%${filters.search.trim()}%`);
      conditions.push(
        `(
          t.name ILIKE $${params.length}
          OR t.role_code ILIKE $${params.length}
          OR REPLACE(t.role_code, '_', ' ') ILIKE $${params.length}
          OR COALESCE(t.description, '') ILIKE $${params.length}
          OR EXISTS (
            SELECT 1 FROM kra_template_items ki
            WHERE ki.template_id = t.id AND ki.title ILIKE $${params.length}
          )
        )`,
      );
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const tplRes = await this.db.query(
      `SELECT t.*
       FROM kra_templates t
       ${whereClause}
       ORDER BY t.is_predefined DESC, t.updated_at DESC, t.id DESC`,
      params,
    );

    if (tplRes.rows.length === 0) {
      return [];
    }

    const templateIds = tplRes.rows.map((r) => Number(r.id));
    const itemsRes = await this.db.query(
      `SELECT *
       FROM kra_template_items
       WHERE template_id = ANY($1::bigint[])
       ORDER BY template_id ASC, sort_order ASC, id ASC`,
      [templateIds],
    );

    return this.mapTemplateRows(tplRes.rows, itemsRes.rows);
  }

  async getTemplateById(id: number) {
    const templateId = this.assertPositiveInt(id, 'templateId');
    return this.loadTemplateById(templateId);
  }

  async createTemplate(
    actor: PerformanceActor,
    payload: SaveTemplatePayload,
  ) {
    const validated = this.validateTemplatePayload(payload);

    return this.db.withTransaction(async (client) => {
      const dupRes = await client.query(
        `SELECT id FROM kra_templates WHERE LOWER(TRIM(name)) = LOWER(TRIM($1))`,
        [validated.name],
      );
      if (dupRes.rows[0]) {
        throw new ConflictException(
          'Another template already uses this name.',
        );
      }

      const seqRes = await client.query(
        `SELECT nextval('kra_templates_id_seq') AS next_id`,
      );
      const nextId = Number(seqRes.rows[0].next_id);
      const slug = validated.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 32);
      const templateCode = `tpl_${slug || 'custom'}_${nextId}`;

      await client.query(
        `INSERT INTO kra_templates (
           id, template_code, name, role_code, description,
           is_predefined, created_by_employee_id, updated_by_employee_id
         )
         VALUES ($1, $2, $3, $4, $5, FALSE, $6, $6)`,
        [
          nextId,
          templateCode,
          validated.name,
          validated.roleCode,
          validated.description,
          actor.employeeId,
        ],
      );

      await this.replaceTemplateItems(client, nextId, validated.kras);
      return this.loadTemplateById(nextId, client);
    });
  }

  async updateTemplate(
    actor: PerformanceActor,
    id: number,
    payload: SaveTemplatePayload,
  ) {
    const templateId = this.assertPositiveInt(id, 'templateId');
    const validated = this.validateTemplatePayload(payload);

    return this.db.withTransaction(async (client) => {
      const lockRes = await client.query(
        `SELECT id, name, is_predefined
         FROM kra_templates
         WHERE id = $1
         FOR UPDATE`,
        [templateId],
      );
      if (!lockRes.rows[0]) {
        throw new NotFoundException(`KRA template #${templateId} not found`);
      }

      const dupRes = await client.query(
        `SELECT id
         FROM kra_templates
         WHERE LOWER(TRIM(name)) = LOWER(TRIM($1))
           AND id <> $2`,
        [validated.name, templateId],
      );
      if (dupRes.rows[0]) {
        throw new ConflictException(
          'Another template already uses this name.',
        );
      }

      await client.query(
        `UPDATE kra_templates
         SET name = $1,
             role_code = $2,
             description = $3,
             updated_by_employee_id = $4,
             updated_at = NOW()
         WHERE id = $5`,
        [
          validated.name,
          validated.roleCode,
          validated.description,
          actor.employeeId,
          templateId,
        ],
      );

      await this.replaceTemplateItems(client, templateId, validated.kras);
      return this.loadTemplateById(templateId, client);
    });
  }

  async deleteTemplate(id: number) {
    const templateId = this.assertPositiveInt(id, 'templateId');

    return this.db.withTransaction(async (client) => {
      const lockRes = await client.query(
        `SELECT id, name, is_predefined
         FROM kra_templates
         WHERE id = $1
         FOR UPDATE`,
        [templateId],
      );
      const existing = lockRes.rows[0];
      if (!existing) {
        throw new NotFoundException(`KRA template #${templateId} not found`);
      }
      if (existing.is_predefined) {
        throw new ForbiddenException(
          'Predefined templates cannot be deleted.',
        );
      }

      const activeAssignmentsRes = await client.query(
        `SELECT COUNT(*)::int AS active_count
         FROM kra_assignments
         WHERE template_id = $1
           AND status IN ('ASSIGNED', 'IN_PROGRESS', 'SUBMITTED', 'REVIEWED')`,
        [templateId],
      );
      if (Number(activeAssignmentsRes.rows[0]?.active_count ?? 0) > 0) {
        throw new ConflictException(
          `Cannot delete "${existing.name}" because it has active KRA assignments.`,
        );
      }

      await client.query(`DELETE FROM kra_templates WHERE id = $1`, [
        templateId,
      ]);

      return {
        deleted: true,
        id: templateId,
        name: existing.name,
      };
    });
  }

  // 3. Assignable Employees Directory

  async listAssignableEmployees(
    actor: PerformanceActor,
    filters: { roleCode?: string; search?: string },
  ) {
    const conditions: string[] = [
      `e.is_active = TRUE`,
      `e.status <> 'INACTIVE'`,
    ];
    const params: any[] = [];

    if (actor.roleCode === 'DEPT_MANAGER') {
      params.push(actor.departmentId);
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
      roleLabel: formatRoleLabel(r.role_code),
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

  // 4. KRA Assignments & Progress Tracking

  private mapAssignmentRows(assignmentRows: any[], taskRows: any[]) {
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
      const completedTasks = tasks.filter(
        (t) => t.status === 'COMPLETED',
      ).length;

      return {
        id,
        assignmentCode: row.assignment_code,
        templateId: row.template_id ? Number(row.template_id) : null,
        templateName: row.template_name_snapshot,
        roleCode: row.role_code_snapshot,
        roleLabel: formatRoleLabel(row.role_code_snapshot),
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
        status: row.status,
        overallProgress: Number(row.overall_progress),
        weightedScore:
          row.weighted_score !== null ? Number(row.weighted_score) : null,
        totalTasks: tasks.length,
        completedTasks,
        hrRemarks: row.hr_remarks ?? null,
        managerRemarks: row.manager_remarks ?? null,
        employeeRemarks: row.employee_remarks ?? null,
        submittedAt: row.submitted_at,
        reviewedAt: row.reviewed_at,
        completedAt: row.completed_at,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        tasks,
      };
    });
  }

  private async fetchAssignmentRows(
    whereClause: string,
    params: any[],
    client?: PoolClient,
  ) {
    const res = await this.db.query(
      `SELECT
         ka.*,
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

    if (res.rows.length === 0) {
      return [];
    }

    const assignmentIds = res.rows.map((r) => Number(r.id));
    const tasksRes = await this.db.query(
      `SELECT *
       FROM kra_assignment_tasks
       WHERE assignment_id = ANY($1::bigint[])
       ORDER BY assignment_id ASC, sort_order ASC, id ASC`,
      [assignmentIds],
      client,
    );

    return this.mapAssignmentRows(res.rows, tasksRes.rows);
  }

  async createAssignments(
    actor: PerformanceActor,
    payload: CreateAssignmentPayload,
  ) {
    const templateId = this.assertPositiveInt(payload?.templateId, 'templateId');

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
      ...new Set(rawIds.map((id) => this.assertPositiveInt(id, 'employeeId'))),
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
      throw new BadRequestException(
        'periodEnd must be on or after periodStart',
      );
    }
    if (dueDate < periodStart) {
      throw new BadRequestException('dueDate must be on or after periodStart');
    }

    const reviewerOverride =
      payload?.reviewerEmployeeId !== undefined &&
      payload?.reviewerEmployeeId !== null
        ? this.assertPositiveInt(payload.reviewerEmployeeId, 'reviewerEmployeeId')
        : null;

    const hrRemarks = payload?.hrRemarks?.trim() || null;

    return this.db.withTransaction(async (client) => {
      const tplLock = await client.query(
        `SELECT * FROM kra_templates WHERE id = $1 FOR UPDATE`,
        [templateId],
      );
      const template = tplLock.rows[0];
      if (!template) {
        throw new NotFoundException(`KRA template #${templateId} not found`);
      }

      const templateRoleCode = String(template.role_code ?? '')
        .trim()
        .toUpperCase();
      if (!templateRoleCode) {
        throw new ConflictException(
          `KRA template "${template.name}" does not have a role configured`,
        );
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
        `SELECT id, full_name, role_code, reporting_manager_id, is_active, status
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
          throw new BadRequestException(
            `Employee #${empId} not found or inactive`,
          );
        }
        const employeeRoleCode = String(emp.role_code ?? '')
          .trim()
          .toUpperCase();
        if (employeeRoleCode !== templateRoleCode) {
          throw new BadRequestException(
            `Employee ${emp.full_name} has role ${formatRoleLabel(employeeRoleCode)}, but template "${template.name}" is for ${formatRoleLabel(templateRoleCode)}. Select employees from the template role only.`,
          );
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
             role_code_snapshot, employee_id, reviewer_employee_id,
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
            templateRoleCode,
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

        for (let i = 0; i < items.length; i += 1) {
          const item = items[i];
          await client.query(
            `INSERT INTO kra_assignment_tasks (
               assignment_id, source_kra_item_id, title, description,
               weightage, sort_order, status, progress_percent
             )
             VALUES ($1, $2, $3, $4, $5, $6, 'PENDING', 0)`,
            [
              nextId,
              item.id,
              item.title,
              item.description ?? '',
              Number(item.weightage),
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
      roleCode?: string;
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
    }

    if (filters.roleCode && filters.roleCode.trim() !== '') {
      params.push(filters.roleCode.trim().toUpperCase());
      conditions.push(`LOWER(ka.role_code_snapshot) = LOWER($${params.length})`);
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
      const tplId = this.assertPositiveInt(filters.templateId, 'templateId');
      params.push(tplId);
      conditions.push(`ka.template_id = $${params.length}`);
    }

    if (filters.employeeId) {
      const empId = this.assertPositiveInt(filters.employeeId, 'employeeId');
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
          OR ka.role_code_snapshot ILIKE $${params.length}
          OR REPLACE(ka.role_code_snapshot, '_', ' ') ILIKE $${params.length}
          OR ka.review_cycle ILIKE $${params.length}
          OR emp.full_name ILIKE $${params.length}
          OR emp.employee_code ILIKE $${params.length}
        )`,
      );
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    return this.fetchAssignmentRows(whereClause, params);
  }

  async getMyAssignments(actor: PerformanceActor) {
    return this.fetchAssignmentRows(`WHERE ka.employee_id = $1`, [
      actor.employeeId,
    ]);
  }

  private assertAssignmentReadAccess(actor: PerformanceActor, assignment: any) {
    if (actor.roleCode === 'ADMIN' || actor.roleCode === 'HR_ADMIN') {
      return;
    }
    if (
      assignment.employeeId === actor.employeeId ||
      assignment.reviewerEmployeeId === actor.employeeId
    ) {
      return;
    }
    if (
      actor.roleCode === 'DEPT_MANAGER' &&
      assignment.employeeDepartmentId === actor.departmentId
    ) {
      return;
    }
    throw new ForbiddenException(
      'You do not have permission to view this KRA assignment',
    );
  }

  async getAssignmentById(actor: PerformanceActor, id: number) {
    const assignmentId = this.assertPositiveInt(id, 'assignmentId');
    const rows = await this.fetchAssignmentRows(`WHERE ka.id = $1`, [
      assignmentId,
    ]);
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
    const assignmentId = this.assertPositiveInt(
      assignmentIdRaw,
      'assignmentId',
    );
    const taskId = this.assertPositiveInt(taskIdRaw, 'taskId');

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
        throw new NotFoundException(
          `KRA assignment #${assignmentId} not found`,
        );
      }

      if (
        assignment.status === 'COMPLETED' ||
        assignment.status === 'CANCELLED'
      ) {
        throw new ConflictException(
          `Cannot update tasks for assignment ${assignment.assignment_code} in status ${assignment.status}`,
        );
      }

      const isHrOrAdmin =
        actor.roleCode === 'HR_ADMIN' || actor.roleCode === 'ADMIN';
      const isAssignee = Number(assignment.employee_id) === actor.employeeId;
      const isReviewer =
        assignment.reviewer_employee_id !== null &&
        Number(assignment.reviewer_employee_id) === actor.employeeId;
      const isDeptManager =
        actor.roleCode === 'DEPT_MANAGER' &&
        Number(assignment.employee_department_id) === actor.departmentId;
      const canReview = isHrOrAdmin || isReviewer || isDeptManager;

      if (!isAssignee && !canReview) {
        throw new ForbiddenException(
          'You do not have permission to update this KRA task',
        );
      }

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

      const hasManagerFields =
        payload.managerRating !== undefined ||
        payload.managerComments !== undefined;
      if (hasManagerFields && !canReview) {
        throw new ForbiddenException(
          'Only a reviewer, department manager, or HR Admin can submit manager ratings or comments',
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
        if (nextTaskStatus === 'COMPLETED' && payload.progressPercent === undefined) {
          nextProgress = 100;
        }
      } else if (payload.progressPercent !== undefined) {
        if (nextProgress === 100) {
          nextTaskStatus = 'COMPLETED';
        } else if (nextProgress > 0) {
          nextTaskStatus = 'IN_PROGRESS';
        } else {
          nextTaskStatus = 'PENDING';
        }
      }

      let nextSelfRating =
        task.self_rating !== null ? Number(task.self_rating) : null;
      if (payload.selfRating !== undefined) {
        if (payload.selfRating === null) {
          nextSelfRating = null;
        } else {
          const parsed = Number(payload.selfRating);
          if (!Number.isFinite(parsed) || parsed < 0 || parsed > 10) {
            throw new BadRequestException(
              'selfRating must be a number between 0 and 10',
            );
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
            throw new BadRequestException(
              'managerRating must be a number between 0 and 10',
            );
          }
          nextManagerRating = roundWeightage(parsed);
        }
      }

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
             status = $2,
             self_rating = $3,
             self_comments = $4,
             manager_rating = $5,
             manager_comments = $6,
             completed_at = CASE
               WHEN $2 = 'COMPLETED' THEN COALESCE(completed_at, NOW())
               ELSE NULL
             END,
             updated_at = NOW()
         WHERE id = $7`,
        [
          nextProgress,
          nextTaskStatus,
          nextSelfRating,
          nextSelfComments,
          nextManagerRating,
          nextManagerComments,
          taskId,
        ],
      );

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
        nextAssignmentStatus === 'ASSIGNED' &&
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
      );
      return updatedRows[0];
    });
  }

  async updateAssignmentStatus(
    actor: PerformanceActor,
    id: number,
    payload: UpdateAssignmentStatusPayload,
  ) {
    const assignmentId = this.assertPositiveInt(id, 'assignmentId');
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
        throw new NotFoundException(
          `KRA assignment #${assignmentId} not found`,
        );
      }

      const currentStatus = existing.status as AssignmentStatus;
      if (currentStatus === nextStatus) {
        throw new ConflictException(
          `Assignment ${existing.assignment_code} is already in status ${nextStatus}`,
        );
      }

      const allowedNext = ASSIGNMENT_STATUS_TRANSITIONS[currentStatus] ?? [];
      if (!allowedNext.includes(nextStatus)) {
        throw new BadRequestException(
          `Cannot transition assignment ${existing.assignment_code} from ${currentStatus} to ${nextStatus}`,
        );
      }

      const isHrOrAdmin =
        actor.roleCode === 'HR_ADMIN' || actor.roleCode === 'ADMIN';
      const isAssignee = Number(existing.employee_id) === actor.employeeId;
      const isReviewer =
        existing.reviewer_employee_id !== null &&
        Number(existing.reviewer_employee_id) === actor.employeeId;
      const isDeptManager =
        actor.roleCode === 'DEPT_MANAGER' &&
        Number(existing.employee_department_id) === actor.departmentId;
      const canReview = isHrOrAdmin || isReviewer || isDeptManager;

      if (nextStatus === 'SUBMITTED' && !isAssignee && !isHrOrAdmin) {
        throw new ForbiddenException(
          'Only the assigned employee or HR Admin can submit this KRA assignment',
        );
      }
      if (nextStatus === 'REVIEWED' && !canReview) {
        throw new ForbiddenException(
          'Only a reviewer, department manager, or HR Admin can mark an assignment as REVIEWED',
        );
      }
      if (
        (nextStatus === 'COMPLETED' || nextStatus === 'CANCELLED') &&
        !isHrOrAdmin
      ) {
        throw new ForbiddenException(
          `Only HR Admin or Admin can transition an assignment to ${nextStatus}`,
        );
      }
      if (nextStatus === 'IN_PROGRESS' && !isAssignee && !canReview) {
        throw new ForbiddenException(
          'You do not have permission to update this assignment status',
        );
      }

      await client.query(
        `UPDATE kra_assignments
         SET status = $1::varchar,
             employee_remarks = COALESCE($2, employee_remarks),
             manager_remarks = COALESCE($3, manager_remarks),
             hr_remarks = COALESCE($4, hr_remarks),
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
      );
      return updatedRows[0];
    });
  }

  async deleteAssignment(id: number) {
    const assignmentId = this.assertPositiveInt(id, 'assignmentId');

    return this.db.withTransaction(async (client) => {
      const lockRes = await client.query(
        `SELECT id, assignment_code, status
         FROM kra_assignments
         WHERE id = $1
         FOR UPDATE`,
        [assignmentId],
      );
      const existing = lockRes.rows[0];
      if (!existing) {
        throw new NotFoundException(
          `KRA assignment #${assignmentId} not found`,
        );
      }

      if (existing.status === 'COMPLETED') {
        throw new ConflictException(
          `Completed assignment ${existing.assignment_code} cannot be deleted`,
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
