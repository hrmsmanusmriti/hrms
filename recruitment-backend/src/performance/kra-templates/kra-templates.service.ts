import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PoolClient } from 'pg';
import { DatabaseService } from '../../database/database.service';
import {
  ALLOWED_TEMPLATE_STATUSES,
  KraTemplateStatus,
  roundWeightage,
  TARGET_WEIGHTAGE,
} from '../../common/performance.constants';
import { PerformanceActor, SaveTemplatePayload } from '../performance.types';
import { assertPositiveInt } from '../performance.utils';

@Injectable()
export class KraTemplatesService {
  constructor(private readonly db: DatabaseService) {}

  private validateTemplateHeader(payload: SaveTemplatePayload) {
    const name = String(payload?.name ?? '').trim();
    if (!name) throw new BadRequestException('Template name is required.');
    if (name.length > 80) {
      throw new BadRequestException('Template name must be 80 characters or fewer.');
    }

    const designationId =
      payload?.designationId !== undefined &&
      payload?.designationId !== null &&
      String(payload.designationId).trim() !== ''
        ? assertPositiveInt(payload.designationId, 'designationId')
        : null;

    const roleInput = String(payload?.role ?? payload?.department ?? '').trim();
    if (!designationId && !roleInput) {
      throw new BadRequestException('Role is required.');
    }
    if (roleInput.length > 120) {
      throw new BadRequestException('Role must be 120 characters or fewer.');
    }

    const departmentId =
      payload?.departmentId !== undefined && payload?.departmentId !== null
        ? assertPositiveInt(payload.departmentId, 'departmentId')
        : null;

    const status = (payload?.status ?? 'ACTIVE').trim().toUpperCase() as KraTemplateStatus;
    if (!ALLOWED_TEMPLATE_STATUSES.includes(status)) {
      throw new BadRequestException(
        `status must be one of: ${ALLOWED_TEMPLATE_STATUSES.join(', ')}`,
      );
    }

    const description = String(payload?.description ?? '').trim();
    if (description.length > 300) {
      throw new BadRequestException('Description must be 300 characters or fewer.');
    }

    if (!Array.isArray(payload?.kras) || payload.kras.length === 0) {
      throw new BadRequestException('Select at least one KRA item for this template.');
    }

    return {
      name,
      roleInput,
      designationId,
      departmentInput: String(payload?.department ?? '').trim(),
      departmentId,
      status,
      description,
    };
  }

  private async resolveTemplateRole(
    client: PoolClient,
    designationId: number | null,
    roleInput: string,
    departmentInput: string,
  ) {
    let resolvedDesignationId = designationId;
    let roleName = roleInput;

    if (resolvedDesignationId !== null) {
      const desRes = await client.query(
        `SELECT id, title FROM designations WHERE id = $1 AND is_active = TRUE`,
        [resolvedDesignationId],
      );
      const des = desRes.rows[0];
      if (!des) {
        throw new BadRequestException('Invalid designationId');
      }
      roleName = String(des.title).trim();
    } else if (roleName && roleName.toLowerCase() !== 'all roles') {
      const desRes = await client.query(
        `SELECT id, title FROM designations WHERE is_active = TRUE AND LOWER(TRIM(title)) = LOWER(TRIM($1)) LIMIT 1`,
        [roleName],
      );
      if (desRes.rows[0]) {
        resolvedDesignationId = Number(desRes.rows[0].id);
        roleName = String(desRes.rows[0].title).trim();
      }
    }

    if (!roleName) roleName = 'All Roles';
    const department = (departmentInput || roleName).slice(0, 60);

    return {
      roleName,
      designationId: resolvedDesignationId,
      department,
    };
  }

  private async resolveTemplateKras(
    client: PoolClient,
    rawKras: SaveTemplatePayload['kras'],
  ) {
    const requestedItemIds = [
      ...new Set(
        rawKras
          .filter((k) => k?.kraItemId !== undefined && k?.kraItemId !== null)
          .map((k) => assertPositiveInt(k.kraItemId, 'kraItemId')),
      ),
    ];

    const libraryById = new Map<number, any>();
    if (requestedItemIds.length > 0) {
      const libRes = await client.query(
        `SELECT id, item_code, title, description, kpi_metric, status
         FROM kra_items
         WHERE id = ANY($1::bigint[])`,
        [requestedItemIds],
      );
      for (const row of libRes.rows) {
        libraryById.set(Number(row.id), row);
      }
    }

    const seenItemIds = new Set<number>();
    const seenTitles = new Set<string>();
    const normalizedKras: Array<{
      kraItemId: number | null;
      itemCode: string;
      title: string;
      description: string;
      kpiMetric: string;
      weightage: number;
      sortOrder: number;
    }> = [];

    for (let index = 0; index < rawKras.length; index += 1) {
      const rawKra = rawKras[index];
      let kraItemId: number | null = null;
      let title = '';
      let kraDesc = '';
      let kpiMetric = '';
      let itemCode = '';

      if (rawKra?.kraItemId !== undefined && rawKra?.kraItemId !== null) {
        kraItemId = assertPositiveInt(rawKra.kraItemId, 'kraItemId');
        if (seenItemIds.has(kraItemId)) {
          throw new BadRequestException('Each KRA item can only be selected once per template.');
        }
        seenItemIds.add(kraItemId);

        const libItem = libraryById.get(kraItemId);
        if (!libItem) {
          throw new BadRequestException(`Selected KRA item #${kraItemId} does not exist.`);
        }
        if (libItem.status === 'ARCHIVED') {
          throw new BadRequestException(
            `KRA item "${libItem.title}" is archived and cannot be added.`,
          );
        }

        title = String(libItem.title).trim();
        kraDesc = String(libItem.description ?? '').trim();
        kpiMetric = String(libItem.kpi_metric ?? '').trim();
        itemCode = String(libItem.item_code).trim();
      } else {
        title = String(rawKra?.title ?? '').trim();
        if (!title) {
          throw new BadRequestException(`KRA #${index + 1}: Select a KRA item or enter a title.`);
        }
        if (title.length > 100) {
          throw new BadRequestException(`KRA #${index + 1}: Keep the KRA name under 100 characters.`);
        }
        kraDesc = String(rawKra?.description ?? '').trim();
        if (kraDesc.length > 240) {
          throw new BadRequestException(`KRA #${index + 1}: Description must be 240 characters or fewer.`);
        }
        kpiMetric = String(rawKra?.kpiMetric ?? '').trim();
        if (kpiMetric.length > 150) {
          throw new BadRequestException(`KRA #${index + 1}: KPI metric must be 150 characters or fewer.`);
        }
        itemCode = String(rawKra?.itemCode ?? '').trim();
      }

      const titleKey = title.toLowerCase();
      if (seenTitles.has(titleKey)) {
        throw new BadRequestException('KRA names must be unique within a template.');
      }
      seenTitles.add(titleKey);

      const weightageNum = Number(rawKra?.weightage);
      if (!Number.isFinite(weightageNum) || weightageNum <= 0 || weightageNum > 100) {
        throw new BadRequestException(
          `KRA "${title}": Weightage must be greater than 0 and up to 100.`,
        );
      }

      const roundedWeightage = roundWeightage(weightageNum);
      if (!itemCode) {
        itemCode = `kra_${titleKey.replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || index + 1}`;
      }

      normalizedKras.push({
        kraItemId,
        itemCode,
        title,
        description: kraDesc,
        kpiMetric,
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

    return normalizedKras;
  }

  private mapTemplateRows(templateRows: any[], itemRows: any[]) {
    const itemsByTemplateId = new Map<number, any[]>();
    for (const item of itemRows) {
      const tplId = Number(item.template_id);
      const bucket = itemsByTemplateId.get(tplId) ?? [];
      bucket.push({
        id: Number(item.id),
        kraItemId: item.kra_item_id ? Number(item.kra_item_id) : null,
        itemCode: item.item_code,
        title: item.title,
        description: item.description ?? '',
        kpiMetric: item.kpi_metric ?? '',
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
      const role =
        row.designation_title ?? row.role_name ?? row.department ?? 'All Roles';
      return {
        id,
        templateCode: row.template_code,
        name: row.name,
        role,
        department: row.department ?? role,
        departmentId: row.department_id ? Number(row.department_id) : null,
        departmentName: row.department_name ?? row.department ?? role,
        designationId: row.designation_id ? Number(row.designation_id) : null,
        designationTitle: row.designation_title ?? null,
        status: row.status ?? 'ACTIVE',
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

  private async loadTemplateById(templateId: number, client?: PoolClient) {
    const tplRes = await this.db.query(
      `SELECT
         t.*,
         d.name AS department_name,
         des.title AS designation_title
       FROM kra_templates t
       LEFT JOIN departments d ON d.id = t.department_id
       LEFT JOIN designations des ON des.id = t.designation_id
       WHERE t.id = $1`,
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
      kraItemId: number | null;
      itemCode: string;
      title: string;
      description: string;
      kpiMetric: string;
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
           template_id, kra_item_id, item_code, title, description, kpi_metric, weightage, sort_order
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          templateId,
          kra.kraItemId,
          kra.itemCode,
          kra.title,
          kra.description,
          kra.kpiMetric || null,
          kra.weightage,
          kra.sortOrder,
        ],
      );
    }
  }

  async listDepartments(): Promise<string[]> {
    const res = await this.db.query(
      `SELECT DISTINCT department FROM kra_templates ORDER BY department ASC`,
    );
    return res.rows.map((r) => r.department).filter(Boolean);
  }

  async listRoles(): Promise<string[]> {
    const res = await this.db.query(
      `SELECT DISTINCT COALESCE(des.title, t.role_name, t.department) AS role
       FROM kra_templates t
       LEFT JOIN designations des ON des.id = t.designation_id
       ORDER BY role ASC`,
    );
    return res.rows.map((r) => r.role).filter(Boolean);
  }

  async listTemplates(filters: {
    search?: string;
    role?: string;
    designationId?: string;
    department?: string;
    predefined?: string;
    status?: string;
  }) {
    const conditions: string[] = [];
    const params: any[] = [];

    if (filters.designationId) {
      const desId = assertPositiveInt(filters.designationId, 'designationId');
      params.push(desId);
      conditions.push(`t.designation_id = $${params.length}`);
    } else {
      const roleFilter = filters.role ?? filters.department;
      if (
        roleFilter !== undefined &&
        roleFilter.trim() !== '' &&
        roleFilter.trim().toLowerCase() !== 'all'
      ) {
        params.push(roleFilter.trim());
        conditions.push(
          `LOWER(COALESCE(des.title, t.role_name, t.department)) = LOWER($${params.length})`,
        );
      }
    }

    if (filters.predefined !== undefined && filters.predefined !== '') {
      const normalized = filters.predefined.trim().toLowerCase();
      if (normalized !== 'true' && normalized !== 'false') {
        throw new BadRequestException('predefined filter must be true or false');
      }
      params.push(normalized === 'true');
      conditions.push(`t.is_predefined = $${params.length}`);
    }

    if (filters.status !== undefined && filters.status.trim() !== '') {
      const status = filters.status.trim().toUpperCase() as KraTemplateStatus;
      if (!ALLOWED_TEMPLATE_STATUSES.includes(status)) {
        throw new BadRequestException(
          `status must be one of: ${ALLOWED_TEMPLATE_STATUSES.join(', ')}`,
        );
      }
      params.push(status);
      conditions.push(`t.status = $${params.length}`);
    }

    if (filters.search !== undefined && filters.search.trim() !== '') {
      params.push(`%${filters.search.trim()}%`);
      conditions.push(
        `(
          t.name ILIKE $${params.length}
          OR COALESCE(des.title, t.role_name, t.department) ILIKE $${params.length}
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
      `SELECT
         t.*,
         d.name AS department_name,
         des.title AS designation_title
       FROM kra_templates t
       LEFT JOIN departments d ON d.id = t.department_id
       LEFT JOIN designations des ON des.id = t.designation_id
       ${whereClause}
       ORDER BY t.is_predefined DESC, t.updated_at DESC, t.id DESC`,
      params,
    );

    if (tplRes.rows.length === 0) return [];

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
    const templateId = assertPositiveInt(id, 'templateId');
    return this.loadTemplateById(templateId);
  }

  async createTemplate(actor: PerformanceActor, payload: SaveTemplatePayload) {
    const validated = this.validateTemplateHeader(payload);

    return this.db.withTransaction(async (client) => {
      const normalizedKras = await this.resolveTemplateKras(client, payload.kras);

      const dupRes = await client.query(
        `SELECT id FROM kra_templates WHERE LOWER(TRIM(name)) = LOWER(TRIM($1))`,
        [validated.name],
      );
      if (dupRes.rows[0]) {
        throw new ConflictException('Another template already uses this name.');
      }

      if (validated.departmentId !== null) {
        const dRes = await client.query(
          `SELECT id FROM departments WHERE id = $1 AND is_active = TRUE`,
          [validated.departmentId],
        );
        if (!dRes.rows[0]) {
          throw new BadRequestException('Invalid departmentId');
        }
      }

      const roleInfo = await this.resolveTemplateRole(
        client,
        validated.designationId,
        validated.roleInput,
        validated.departmentInput,
      );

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
           id, template_code, name, department, role_name, department_id, designation_id,
           status, description, is_predefined, created_by_employee_id, updated_by_employee_id
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, FALSE, $10, $10)`,
        [
          nextId,
          templateCode,
          validated.name,
          roleInfo.department,
          roleInfo.roleName,
          validated.departmentId,
          roleInfo.designationId,
          validated.status,
          validated.description,
          actor.employeeId,
        ],
      );

      await this.replaceTemplateItems(client, nextId, normalizedKras);
      return this.loadTemplateById(nextId, client);
    });
  }

  async updateTemplate(
    actor: PerformanceActor,
    id: number,
    payload: SaveTemplatePayload,
  ) {
    const templateId = assertPositiveInt(id, 'templateId');
    const validated = this.validateTemplateHeader(payload);

    return this.db.withTransaction(async (client) => {
      const normalizedKras = await this.resolveTemplateKras(client, payload.kras);

      const lockRes = await client.query(
        `SELECT id, name, is_predefined FROM kra_templates WHERE id = $1 FOR UPDATE`,
        [templateId],
      );
      if (!lockRes.rows[0]) {
        throw new NotFoundException(`KRA template #${templateId} not found`);
      }

      const dupRes = await client.query(
        `SELECT id FROM kra_templates WHERE LOWER(TRIM(name)) = LOWER(TRIM($1)) AND id <> $2`,
        [validated.name, templateId],
      );
      if (dupRes.rows[0]) {
        throw new ConflictException('Another template already uses this name.');
      }

      const roleInfo = await this.resolveTemplateRole(
        client,
        validated.designationId,
        validated.roleInput,
        validated.departmentInput,
      );

      await client.query(
        `UPDATE kra_templates
         SET name = $1,
             department = $2,
             role_name = $3,
             department_id = $4,
             designation_id = $5,
             status = $6,
             description = $7,
             updated_by_employee_id = $8,
             updated_at = NOW()
         WHERE id = $9`,
        [
          validated.name,
          roleInfo.department,
          roleInfo.roleName,
          validated.departmentId,
          roleInfo.designationId,
          validated.status,
          validated.description,
          actor.employeeId,
          templateId,
        ],
      );

      await this.replaceTemplateItems(client, templateId, normalizedKras);
      return this.loadTemplateById(templateId, client);
    });
  }

  async deleteTemplate(id: number) {
    const templateId = assertPositiveInt(id, 'templateId');

    return this.db.withTransaction(async (client) => {
      const lockRes = await client.query(
        `SELECT id, name, is_predefined FROM kra_templates WHERE id = $1 FOR UPDATE`,
        [templateId],
      );
      const existing = lockRes.rows[0];
      if (!existing) {
        throw new NotFoundException(`KRA template #${templateId} not found`);
      }
      if (existing.is_predefined) {
        throw new ForbiddenException('Predefined templates cannot be deleted.');
      }

      const activeAssignmentsRes = await client.query(
        `SELECT COUNT(*)::int AS active_count
         FROM kra_assignments
         WHERE template_id = $1
           AND status IN ('DRAFT', 'ASSIGNED', 'ACKNOWLEDGED', 'IN_PROGRESS', 'SUBMITTED', 'REVIEWED', 'LOCKED')`,
        [templateId],
      );
      if (Number(activeAssignmentsRes.rows[0]?.active_count ?? 0) > 0) {
        throw new ConflictException(
          `Cannot delete "${existing.name}" because it has active KRA assignments.`,
        );
      }

      await client.query(`DELETE FROM kra_templates WHERE id = $1`, [templateId]);

      return { deleted: true, id: templateId, name: existing.name };
    });
  }
}
