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
  roundWeightage,
  TARGET_WEIGHTAGE,
} from '../../common/performance.constants';
import {
  PerformanceActor,
  SaveAppraisalTemplatePayload,
} from '../performance.types';
import { assertPositiveInt } from '../performance.utils';

@Injectable()
export class AppraisalTemplatesService {
  constructor(private readonly db: DatabaseService) {}

  private validateAppraisalTemplatePayload(payload: SaveAppraisalTemplatePayload) {
    const name = String(payload?.name ?? '').trim();
    if (!name) throw new BadRequestException('Appraisal template name is required.');
    if (name.length > 100) {
      throw new BadRequestException('Appraisal template name must be 100 characters or fewer.');
    }

    const description = String(payload?.description ?? '').trim();
    if (description.length > 300) {
      throw new BadRequestException('Description must be 300 characters or fewer.');
    }

    const kraWeightage = roundWeightage(Number(payload?.kraWeightage));
    const competencyWeightage = roundWeightage(Number(payload?.competencyWeightage));
    if (
      !Number.isFinite(kraWeightage) ||
      !Number.isFinite(competencyWeightage) ||
      kraWeightage < 0 ||
      competencyWeightage < 0 ||
      roundWeightage(kraWeightage + competencyWeightage) !== TARGET_WEIGHTAGE
    ) {
      throw new BadRequestException(
        'kraWeightage and competencyWeightage must be >= 0 and add up to 100%.',
      );
    }

    const competenciesRaw = Array.isArray(payload?.competencies)
      ? payload.competencies
      : [];
    if (competencyWeightage > 0 && competenciesRaw.length === 0) {
      throw new BadRequestException(
        'Add at least one competency item when competencyWeightage > 0.',
      );
    }

    const seenCompNames = new Set<string>();
    const competencies = competenciesRaw.map((c, idx) => {
      const competencyName = String(c?.competencyName ?? '').trim();
      if (!competencyName) {
        throw new BadRequestException(`Competency #${idx + 1}: name is required.`);
      }
      if (competencyName.length > 100) {
        throw new BadRequestException(`Competency #${idx + 1}: name max 100 chars.`);
      }
      const key = competencyName.toLowerCase();
      if (seenCompNames.has(key)) {
        throw new BadRequestException('Competency names must be unique within an appraisal template.');
      }
      seenCompNames.add(key);

      const weightage = roundWeightage(Number(c?.weightage));
      if (!Number.isFinite(weightage) || weightage <= 0 || weightage > 100) {
        throw new BadRequestException(
          `Competency "${competencyName}": weightage must be > 0 and <= 100.`,
        );
      }
      return {
        competencyName,
        description: String(c?.description ?? '').trim().slice(0, 240),
        weightage,
        sortOrder: idx + 1,
      };
    });

    if (competencies.length > 0) {
      const compSum = roundWeightage(
        competencies.reduce((s, c) => s + c.weightage, 0),
      );
      if (compSum !== TARGET_WEIGHTAGE) {
        throw new BadRequestException(
          `Competency weightages sum to ${compSum}%, must equal 100%.`,
        );
      }
    }

    const includeSelfReview = payload?.includeSelfReview ?? true;
    const includeManagerReview = payload?.includeManagerReview ?? true;
    const includeHrReview = payload?.includeHrReview ?? true;
    const approvalLevels =
      Array.isArray(payload?.approvalLevels) && payload.approvalLevels.length > 0
        ? payload.approvalLevels.map((l) => String(l).trim().toUpperCase())
        : [
            ...(includeSelfReview ? ['SELF'] : []),
            ...(includeManagerReview ? ['MANAGER'] : []),
            ...(includeHrReview ? ['HR'] : []),
          ];

    return {
      name,
      description,
      ratingScaleId: payload?.ratingScaleId
        ? assertPositiveInt(payload.ratingScaleId, 'ratingScaleId')
        : null,
      kraWeightage,
      competencyWeightage,
      includeSelfReview,
      includeManagerReview,
      includeHrReview,
      approvalLevels,
      isActive: payload?.isActive ?? true,
      competencies,
    };
  }

  async fetchAppraisalTemplates(
    whereClause: string,
    params: any[],
    client?: PoolClient,
  ) {
    const res = await this.db.query(
      `SELECT
         atpl.*,
         rs.scale_code,
         rs.name AS rating_scale_name,
         rs.min_value AS rating_scale_min,
         rs.max_value AS rating_scale_max,
         rs.labels AS rating_scale_labels
       FROM appraisal_templates atpl
       JOIN rating_scales rs ON rs.id = atpl.rating_scale_id
       ${whereClause}
       ORDER BY atpl.is_predefined DESC, atpl.updated_at DESC, atpl.id DESC`,
      params,
      client,
    );

    if (res.rows.length === 0) return [];

    const ids = res.rows.map((r) => Number(r.id));
    const compRes = await this.db.query(
      `SELECT * FROM appraisal_template_competencies
       WHERE appraisal_template_id = ANY($1::bigint[])
       ORDER BY appraisal_template_id ASC, sort_order ASC, id ASC`,
      [ids],
      client,
    );

    const compByTpl = new Map<number, any[]>();
    for (const c of compRes.rows) {
      const tid = Number(c.appraisal_template_id);
      const list = compByTpl.get(tid) ?? [];
      list.push({
        id: Number(c.id),
        competencyName: c.competency_name,
        description: c.description ?? '',
        weightage: Number(c.weightage),
        sortOrder: Number(c.sort_order),
      });
      compByTpl.set(tid, list);
    }

    return res.rows.map((r) => {
      const id = Number(r.id);
      return {
        id,
        templateCode: r.template_code,
        name: r.name,
        description: r.description ?? '',
        ratingScaleId: Number(r.rating_scale_id),
        ratingScale: {
          id: Number(r.rating_scale_id),
          scaleCode: r.scale_code,
          name: r.rating_scale_name,
          minValue: Number(r.rating_scale_min),
          maxValue: Number(r.rating_scale_max),
          labels: Array.isArray(r.rating_scale_labels)
            ? r.rating_scale_labels
            : [],
        },
        kraWeightage: Number(r.kra_weightage),
        competencyWeightage: Number(r.competency_weightage),
        includeSelfReview: Boolean(r.include_self_review),
        includeManagerReview: Boolean(r.include_manager_review),
        includeHrReview: Boolean(r.include_hr_review),
        approvalLevels: Array.isArray(r.approval_levels)
          ? r.approval_levels
          : [],
        predefined: Boolean(r.is_predefined),
        isActive: Boolean(r.is_active),
        competencies: compByTpl.get(id) ?? [],
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      };
    });
  }

  async listAppraisalTemplates() {
    return this.fetchAppraisalTemplates('', []);
  }

  async getAppraisalTemplateById(id: number, client?: PoolClient) {
    const tplId = assertPositiveInt(id, 'appraisalTemplateId');
    const rows = await this.fetchAppraisalTemplates(
      `WHERE atpl.id = $1`,
      [tplId],
      client,
    );
    if (!rows[0]) {
      throw new NotFoundException(`Appraisal template #${tplId} not found`);
    }
    return rows[0];
  }

  async createAppraisalTemplate(
    actor: PerformanceActor,
    payload: SaveAppraisalTemplatePayload,
  ) {
    const validated = this.validateAppraisalTemplatePayload(payload);

    return this.db.withTransaction(async (client) => {
      const dupRes = await client.query(
        `SELECT id FROM appraisal_templates WHERE LOWER(TRIM(name)) = LOWER(TRIM($1))`,
        [validated.name],
      );
      if (dupRes.rows[0]) {
        throw new ConflictException(
          'Another appraisal template already uses this name.',
        );
      }

      let ratingScaleId = validated.ratingScaleId;
      if (ratingScaleId !== null) {
        const rsRes = await client.query(
          `SELECT id FROM rating_scales WHERE id = $1`,
          [ratingScaleId],
        );
        if (!rsRes.rows[0]) {
          throw new BadRequestException('Invalid ratingScaleId');
        }
      } else {
        const defRes = await client.query(
          `SELECT id FROM rating_scales ORDER BY is_default DESC, id ASC LIMIT 1`,
        );
        ratingScaleId = Number(defRes.rows[0]?.id);
      }

      const seqRes = await client.query(
        `SELECT nextval('appraisal_templates_id_seq') AS next_id`,
      );
      const nextId = Number(seqRes.rows[0].next_id);
      const templateCode = `APP-TPL-${String(nextId).padStart(3, '0')}`;

      await client.query(
        `INSERT INTO appraisal_templates (
           id, template_code, name, description, rating_scale_id,
           kra_weightage, competency_weightage,
           include_self_review, include_manager_review, include_hr_review,
           approval_levels, is_predefined, is_active,
           created_by_employee_id, updated_by_employee_id
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, FALSE, $12, $13, $13)`,
        [
          nextId,
          templateCode,
          validated.name,
          validated.description,
          ratingScaleId,
          validated.kraWeightage,
          validated.competencyWeightage,
          validated.includeSelfReview,
          validated.includeManagerReview,
          validated.includeHrReview,
          JSON.stringify(validated.approvalLevels),
          validated.isActive,
          actor.employeeId,
        ],
      );

      for (const comp of validated.competencies) {
        await client.query(
          `INSERT INTO appraisal_template_competencies (
             appraisal_template_id, competency_name, description, weightage, sort_order
           )
           VALUES ($1, $2, $3, $4, $5)`,
          [nextId, comp.competencyName, comp.description, comp.weightage, comp.sortOrder],
        );
      }

      const rows = await this.fetchAppraisalTemplates(
        `WHERE atpl.id = $1`,
        [nextId],
        client,
      );
      return rows[0];
    });
  }

  async updateAppraisalTemplate(
    actor: PerformanceActor,
    id: number,
    payload: SaveAppraisalTemplatePayload,
  ) {
    const tplId = assertPositiveInt(id, 'appraisalTemplateId');
    const validated = this.validateAppraisalTemplatePayload(payload);

    return this.db.withTransaction(async (client) => {
      const lockRes = await client.query(
        `SELECT id FROM appraisal_templates WHERE id = $1 FOR UPDATE`,
        [tplId],
      );
      if (!lockRes.rows[0]) {
        throw new NotFoundException(`Appraisal template #${tplId} not found`);
      }

      const dupRes = await client.query(
        `SELECT id FROM appraisal_templates WHERE LOWER(TRIM(name)) = LOWER(TRIM($1)) AND id <> $2`,
        [validated.name, tplId],
      );
      if (dupRes.rows[0]) {
        throw new ConflictException(
          'Another appraisal template already uses this name.',
        );
      }

      let ratingScaleId = validated.ratingScaleId;
      if (ratingScaleId !== null) {
        const rsRes = await client.query(
          `SELECT id FROM rating_scales WHERE id = $1`,
          [ratingScaleId],
        );
        if (!rsRes.rows[0]) {
          throw new BadRequestException('Invalid ratingScaleId');
        }
      } else {
        const defRes = await client.query(
          `SELECT rating_scale_id FROM appraisal_templates WHERE id = $1`,
          [tplId],
        );
        ratingScaleId = Number(defRes.rows[0].rating_scale_id);
      }

      await client.query(
        `UPDATE appraisal_templates
         SET name = $1,
             description = $2,
             rating_scale_id = $3,
             kra_weightage = $4,
             competency_weightage = $5,
             include_self_review = $6,
             include_manager_review = $7,
             include_hr_review = $8,
             approval_levels = $9::jsonb,
             is_active = $10,
             updated_by_employee_id = $11,
             updated_at = NOW()
         WHERE id = $12`,
        [
          validated.name,
          validated.description,
          ratingScaleId,
          validated.kraWeightage,
          validated.competencyWeightage,
          validated.includeSelfReview,
          validated.includeManagerReview,
          validated.includeHrReview,
          JSON.stringify(validated.approvalLevels),
          validated.isActive,
          actor.employeeId,
          tplId,
        ],
      );

      await client.query(
        `DELETE FROM appraisal_template_competencies WHERE appraisal_template_id = $1`,
        [tplId],
      );
      for (const comp of validated.competencies) {
        await client.query(
          `INSERT INTO appraisal_template_competencies (
             appraisal_template_id, competency_name, description, weightage, sort_order
           )
           VALUES ($1, $2, $3, $4, $5)`,
          [tplId, comp.competencyName, comp.description, comp.weightage, comp.sortOrder],
        );
      }

      const rows = await this.fetchAppraisalTemplates(
        `WHERE atpl.id = $1`,
        [tplId],
        client,
      );
      return rows[0];
    });
  }

  async deleteAppraisalTemplate(id: number) {
    const tplId = assertPositiveInt(id, 'appraisalTemplateId');

    return this.db.withTransaction(async (client) => {
      const lockRes = await client.query(
        `SELECT id, name, is_predefined FROM appraisal_templates WHERE id = $1 FOR UPDATE`,
        [tplId],
      );
      const existing = lockRes.rows[0];
      if (!existing) {
        throw new NotFoundException(`Appraisal template #${tplId} not found`);
      }
      if (existing.is_predefined) {
        throw new ForbiddenException(
          'Predefined appraisal templates cannot be deleted.',
        );
      }

      const usedRes = await client.query(
        `SELECT COUNT(*)::int AS c FROM appraisal_cycles WHERE appraisal_template_id = $1`,
        [tplId],
      );
      if (Number(usedRes.rows[0]?.c ?? 0) > 0) {
        throw new ConflictException(
          `Cannot delete "${existing.name}" because it is linked to appraisal cycles.`,
        );
      }

      await client.query(`DELETE FROM appraisal_templates WHERE id = $1`, [
        tplId,
      ]);
      return { deleted: true, id: tplId, name: existing.name };
    });
  }
}
