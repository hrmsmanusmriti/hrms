import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PoolClient } from 'pg';
import {
  ALLOWED_TEMPLATE_STATUSES,
  KraTemplateStatus,
  roundWeightage,
} from '../../common/performance.constants';
import { DatabaseService } from '../../database/database.service';
import { PerformanceActor, SaveKraItemPayload } from '../performance.types';
import { assertPositiveInt } from '../performance.utils';

@Injectable()
export class KraItemsService {
  constructor(private readonly db: DatabaseService) {}

  private validateKraItemPayload(payload: SaveKraItemPayload) {
    const title = String(payload?.title ?? '').trim();
    if (!title) throw new BadRequestException('KRA item title is required.');
    if (title.length > 100) {
      throw new BadRequestException('KRA item title must be 100 characters or fewer.');
    }

    const designationId =
      payload?.designationId !== undefined && payload?.designationId !== null && String(payload.designationId).trim() !== ''
        ? assertPositiveInt(payload.designationId, 'designationId')
        : null;

    const rawRole = String(payload?.role ?? payload?.department ?? '').trim();
    if (!designationId && !rawRole) {
      throw new BadRequestException('Role is required.');
    }
    if (rawRole.length > 120) {
      throw new BadRequestException('Role must be 120 characters or fewer.');
    }

    const description = String(payload?.description ?? '').trim();
    if (description.length > 240) {
      throw new BadRequestException('Description must be 240 characters or fewer.');
    }

    const kpiMetric = String(payload?.kpiMetric ?? '').trim();
    if (!kpiMetric) throw new BadRequestException('KPI / Metric is required.');
    if (kpiMetric.length > 150) {
      throw new BadRequestException('KPI metric must be 150 characters or fewer.');
    }

    if (
      payload?.defaultWeightage === undefined ||
      payload?.defaultWeightage === null ||
      String(payload.defaultWeightage).trim() === ''
    ) {
      throw new BadRequestException('Suggested weightage is required.');
    }
    const parsedWeightage = Number(payload.defaultWeightage);
    if (!Number.isFinite(parsedWeightage) || parsedWeightage <= 0 || parsedWeightage > 100) {
      throw new BadRequestException(
        'Suggested weightage must be greater than 0 and up to 100.',
      );
    }
    const defaultWeightage = roundWeightage(parsedWeightage);

    const status = (payload?.status ?? 'ACTIVE').trim().toUpperCase() as KraTemplateStatus;
    if (!ALLOWED_TEMPLATE_STATUSES.includes(status)) {
      throw new BadRequestException(
        `status must be one of: ${ALLOWED_TEMPLATE_STATUSES.join(', ')}`,
      );
    }

    return {
      title,
      roleInput: rawRole,
      designationId,
      departmentInput: String(payload?.department ?? '').trim(),
      description,
      kpiMetric,
      defaultWeightage,
      status,
    };
  }

  private async resolveRole(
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

  private mapRow(row: any) {
    const role = row.designation_title ?? row.role_name ?? row.department ?? 'All Roles';
    return {
      id: Number(row.id),
      itemCode: row.item_code,
      title: row.title,
      role,
      designationId: row.designation_id ? Number(row.designation_id) : null,
      designationTitle: row.designation_title ?? null,
      department: row.department ?? role,
      description: row.description ?? '',
      kpiMetric: row.kpi_metric ?? '',
      defaultWeightage:
        row.default_weightage !== null && row.default_weightage !== undefined
          ? Number(row.default_weightage)
          : null,
      status: row.status ?? 'ACTIVE',
      predefined: Boolean(row.is_predefined),
      usageCount: Number(row.usage_count ?? 0),
      createdByEmployeeId: row.created_by_employee_id
        ? Number(row.created_by_employee_id)
        : null,
      updatedByEmployeeId: row.updated_by_employee_id
        ? Number(row.updated_by_employee_id)
        : null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private async fetchItems(whereClause: string, params: any[], client?: PoolClient) {
    const res = await this.db.query(
      `SELECT
         ki.*,
         des.title AS designation_title,
         COUNT(DISTINCT kti.template_id)::int AS usage_count
       FROM kra_items ki
       LEFT JOIN designations des ON des.id = ki.designation_id
       LEFT JOIN kra_template_items kti ON kti.kra_item_id = ki.id
       ${whereClause}
       GROUP BY ki.id, des.title
       ORDER BY ki.is_predefined DESC, ki.updated_at DESC, ki.id DESC`,
      params,
      client,
    );
    return res.rows.map((r) => this.mapRow(r));
  }

  async listKraItems(filters: {
    search?: string;
    role?: string;
    designationId?: string;
    department?: string;
    status?: string;
  }) {
    const conditions: string[] = [];
    const params: any[] = [];

    if (filters.designationId) {
      const desId = assertPositiveInt(filters.designationId, 'designationId');
      params.push(desId);
      conditions.push(`ki.designation_id = $${params.length}`);
    } else {
      const roleFilter = filters.role ?? filters.department;
      if (
        roleFilter !== undefined &&
        roleFilter.trim() !== '' &&
        roleFilter.trim().toLowerCase() !== 'all'
      ) {
        params.push(roleFilter.trim());
        conditions.push(
          `LOWER(COALESCE(des.title, ki.role_name, ki.department)) = LOWER($${params.length})`,
        );
      }
    }

    if (filters.status !== undefined && filters.status.trim() !== '') {
      const status = filters.status.trim().toUpperCase() as KraTemplateStatus;
      if (!ALLOWED_TEMPLATE_STATUSES.includes(status)) {
        throw new BadRequestException(
          `status must be one of: ${ALLOWED_TEMPLATE_STATUSES.join(', ')}`,
        );
      }
      params.push(status);
      conditions.push(`ki.status = $${params.length}`);
    }

    if (filters.search !== undefined && filters.search.trim() !== '') {
      params.push(`%${filters.search.trim()}%`);
      conditions.push(
        `(
          ki.title ILIKE $${params.length}
          OR COALESCE(des.title, ki.role_name, ki.department) ILIKE $${params.length}
          OR COALESCE(ki.kpi_metric, '') ILIKE $${params.length}
          OR COALESCE(ki.description, '') ILIKE $${params.length}
        )`,
      );
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    return this.fetchItems(whereClause, params);
  }

  async getKraItemById(id: number) {
    const itemId = assertPositiveInt(id, 'kraItemId');
    const rows = await this.fetchItems(`WHERE ki.id = $1`, [itemId]);
    if (!rows[0]) {
      throw new NotFoundException(`KRA item #${itemId} not found`);
    }
    return rows[0];
  }

  async createKraItem(actor: PerformanceActor, payload: SaveKraItemPayload) {
    const validated = this.validateKraItemPayload(payload);

    return this.db.withTransaction(async (client) => {
      const dupRes = await client.query(
        `SELECT id FROM kra_items WHERE LOWER(TRIM(title)) = LOWER(TRIM($1))`,
        [validated.title],
      );
      if (dupRes.rows[0]) {
        throw new ConflictException('Another KRA item already uses this title.');
      }

      const roleInfo = await this.resolveRole(
        client,
        validated.designationId,
        validated.roleInput,
        validated.departmentInput,
      );

      const seqRes = await client.query(
        `SELECT nextval('kra_items_id_seq') AS next_id`,
      );
      const nextId = Number(seqRes.rows[0].next_id);
      const slug = validated.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 32);
      const itemCode = `kra_${slug || 'item'}_${nextId}`;

      await client.query(
        `INSERT INTO kra_items (
           id, item_code, title, department, role_name, designation_id,
           description, kpi_metric, default_weightage, status, is_predefined,
           created_by_employee_id, updated_by_employee_id
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, FALSE, $11, $11)`,
        [
          nextId,
          itemCode,
          validated.title,
          roleInfo.department,
          roleInfo.roleName,
          roleInfo.designationId,
          validated.description,
          validated.kpiMetric,
          validated.defaultWeightage,
          validated.status,
          actor.employeeId,
        ],
      );

      const rows = await this.fetchItems(`WHERE ki.id = $1`, [nextId], client);
      return rows[0];
    });
  }

  async updateKraItem(
    actor: PerformanceActor,
    id: number,
    payload: SaveKraItemPayload,
  ) {
    const itemId = assertPositiveInt(id, 'kraItemId');
    const validated = this.validateKraItemPayload(payload);

    return this.db.withTransaction(async (client) => {
      const lockRes = await client.query(
        `SELECT id FROM kra_items WHERE id = $1 FOR UPDATE`,
        [itemId],
      );
      if (!lockRes.rows[0]) {
        throw new NotFoundException(`KRA item #${itemId} not found`);
      }

      const dupRes = await client.query(
        `SELECT id FROM kra_items WHERE LOWER(TRIM(title)) = LOWER(TRIM($1)) AND id <> $2`,
        [validated.title, itemId],
      );
      if (dupRes.rows[0]) {
        throw new ConflictException('Another KRA item already uses this title.');
      }

      const roleInfo = await this.resolveRole(
        client,
        validated.designationId,
        validated.roleInput,
        validated.departmentInput,
      );

      await client.query(
        `UPDATE kra_items
         SET title = $1,
             department = $2,
             role_name = $3,
             designation_id = $4,
             description = $5,
             kpi_metric = $6,
             default_weightage = $7,
             status = $8,
             updated_by_employee_id = $9,
             updated_at = NOW()
         WHERE id = $10`,
        [
          validated.title,
          roleInfo.department,
          roleInfo.roleName,
          roleInfo.designationId,
          validated.description,
          validated.kpiMetric,
          validated.defaultWeightage,
          validated.status,
          actor.employeeId,
          itemId,
        ],
      );

      await client.query(
        `UPDATE kra_template_items
         SET title = $1,
             description = $2,
             kpi_metric = $3,
             updated_at = NOW()
         WHERE kra_item_id = $4`,
        [validated.title, validated.description, validated.kpiMetric, itemId],
      );

      const rows = await this.fetchItems(`WHERE ki.id = $1`, [itemId], client);
      return rows[0];
    });
  }

  async deleteKraItem(id: number) {
    const itemId = assertPositiveInt(id, 'kraItemId');

    return this.db.withTransaction(async (client) => {
      const lockRes = await client.query(
        `SELECT id, title, is_predefined FROM kra_items WHERE id = $1 FOR UPDATE`,
        [itemId],
      );
      const existing = lockRes.rows[0];
      if (!existing) {
        throw new NotFoundException(`KRA item #${itemId} not found`);
      }
      if (existing.is_predefined) {
        throw new ForbiddenException('Predefined KRA items cannot be deleted.');
      }

      const usageRes = await client.query(
        `SELECT COUNT(DISTINCT template_id)::int AS used_count
         FROM kra_template_items
         WHERE kra_item_id = $1`,
        [itemId],
      );
      const usedCount = Number(usageRes.rows[0]?.used_count ?? 0);
      if (usedCount > 0) {
        throw new ConflictException(
          `Cannot delete "${existing.title}" because it is used in ${usedCount} KRA template${usedCount === 1 ? '' : 's'}.`,
        );
      }

      await client.query(`DELETE FROM kra_items WHERE id = $1`, [itemId]);
      return { deleted: true, id: itemId, title: existing.title };
    });
  }
}
