import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import {
  DEFAULT_APPRAISAL_TEMPLATE,
  DEFAULT_RATING_SCALES,
  PREDEFINED_KRA_TEMPLATES,
} from '../common/performance.constants';

@Injectable()
export class PerformanceSeedService implements OnModuleInit {
  private readonly logger = new Logger(PerformanceSeedService.name);

  constructor(private readonly db: DatabaseService) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.seedDefaults();
    } catch (err) {
      this.logger.warn(
        `Performance seed initialization skipped/deferred: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  // Seed rating scales, default appraisal template, and KRA defaults in isolated transactions
  async seedDefaults(): Promise<void> {
    await this.seedRatingScalesAndAppraisalTemplate();
    await this.seedKraDefaults();
  }

  private async seedRatingScalesAndAppraisalTemplate(): Promise<void> {
    await this.db.withTransaction(async (client) => {
      for (const scale of DEFAULT_RATING_SCALES) {
        await client.query(
          `INSERT INTO rating_scales (scale_code, name, min_value, max_value, labels, is_default)
           VALUES ($1, $2, $3, $4, $5::jsonb, $6)
           ON CONFLICT (scale_code) DO NOTHING`,
          [
            scale.scaleCode,
            scale.name,
            scale.minValue,
            scale.maxValue,
            JSON.stringify(scale.labels),
            scale.isDefault,
          ],
        );
      }

      const defaultScaleRes = await client.query(
        `SELECT id FROM rating_scales WHERE scale_code = 'SCALE_1_TO_5' LIMIT 1`,
      );
      const defaultScaleId = defaultScaleRes.rows[0]?.id;
      if (!defaultScaleId) return;

      const appTplRes = await client.query(
        `INSERT INTO appraisal_templates (
           template_code, name, description, rating_scale_id,
           kra_weightage, competency_weightage,
           include_self_review, include_manager_review, include_hr_review,
           approval_levels, is_predefined, is_active
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, TRUE, TRUE)
         ON CONFLICT DO NOTHING
         RETURNING id`,
        [
          DEFAULT_APPRAISAL_TEMPLATE.templateCode,
          DEFAULT_APPRAISAL_TEMPLATE.name,
          DEFAULT_APPRAISAL_TEMPLATE.description,
          defaultScaleId,
          DEFAULT_APPRAISAL_TEMPLATE.kraWeightage,
          DEFAULT_APPRAISAL_TEMPLATE.competencyWeightage,
          DEFAULT_APPRAISAL_TEMPLATE.includeSelfReview,
          DEFAULT_APPRAISAL_TEMPLATE.includeManagerReview,
          DEFAULT_APPRAISAL_TEMPLATE.includeHrReview,
          JSON.stringify(DEFAULT_APPRAISAL_TEMPLATE.approvalLevels),
        ],
      );

      const appTplId = appTplRes.rows[0]?.id;
      if (!appTplId) return;

      for (let i = 0; i < DEFAULT_APPRAISAL_TEMPLATE.competencies.length; i += 1) {
        const comp = DEFAULT_APPRAISAL_TEMPLATE.competencies[i];
        await client.query(
          `INSERT INTO appraisal_template_competencies (
             appraisal_template_id, competency_name, description, weightage, sort_order
           )
           VALUES ($1, $2, $3, $4, $5)`,
          [
            appTplId,
            comp.competencyName,
            comp.description,
            comp.weightage,
            i + 1,
          ],
        );
      }
    });
  }

  private async seedKraDefaults(): Promise<void> {
    await this.db.withTransaction(async (client) => {
      const legacyRoleColRes = await client.query(
        `SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'public'
           AND table_name = 'kra_templates'
           AND column_name = 'role_code'
         LIMIT 1`,
      );
      const hasLegacyRoleCode = legacyRoleColRes.rows.length > 0;

      for (const preset of PREDEFINED_KRA_TEMPLATES) {
        let presetDesId: number | null = null;
        if (preset.role && preset.role.toLowerCase() !== 'all roles') {
          const desRes = await client.query(
            `SELECT id FROM designations WHERE is_active = TRUE AND LOWER(TRIM(title)) = LOWER(TRIM($1)) LIMIT 1`,
            [preset.role],
          );
          if (desRes.rows[0]) {
            presetDesId = Number(desRes.rows[0].id);
          }
        }

        for (const item of preset.kras) {
          await client.query(
            `INSERT INTO kra_items (
               item_code, title, department, role_name, designation_id,
               description, kpi_metric, default_weightage, status, is_predefined
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'ACTIVE', TRUE)
             ON CONFLICT DO NOTHING`,
            [
              item.itemCode,
              item.title,
              preset.department,
              preset.role,
              presetDesId,
              item.description,
              item.kpiMetric,
              item.weightage,
            ],
          );

          await client.query(
            `UPDATE kra_items
             SET role_name = $1,
                 designation_id = COALESCE(designation_id, $2)
             WHERE item_code = $3
               AND (role_name = 'All Roles' OR role_name IS NULL)`,
            [preset.role, presetDesId, item.itemCode],
          );
        }

        const legacyRoleCode =
          preset.templateCode === 'tpl_manager'
            ? 'DEPT_MANAGER'
            : preset.templateCode === 'tpl_hr_executive'
              ? 'HR_ADMIN'
              : 'EMPLOYEE';

        const insertedRes = hasLegacyRoleCode
          ? await client.query(
              `INSERT INTO kra_templates (
                 template_code, name, department, role_name, role_code, designation_id,
                 description, is_predefined, status
               )
               VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, 'ACTIVE')
               ON CONFLICT DO NOTHING
               RETURNING id`,
              [
                preset.templateCode,
                preset.name,
                preset.department,
                preset.role,
                legacyRoleCode,
                presetDesId,
                preset.description,
              ],
            )
          : await client.query(
              `INSERT INTO kra_templates (
                 template_code, name, department, role_name, designation_id,
                 description, is_predefined, status
               )
               VALUES ($1, $2, $3, $4, $5, $6, TRUE, 'ACTIVE')
               ON CONFLICT DO NOTHING
               RETURNING id`,
              [
                preset.templateCode,
                preset.name,
                preset.department,
                preset.role,
                presetDesId,
                preset.description,
              ],
            );

        await client.query(
          `UPDATE kra_templates
           SET role_name = $1,
               designation_id = COALESCE(designation_id, $2)
           WHERE template_code = $3
             AND (role_name = 'All Roles' OR role_name IS NULL)`,
          [preset.role, presetDesId, preset.templateCode],
        );

        const templateId = insertedRes.rows[0]?.id;
        if (templateId) {
          for (let i = 0; i < preset.kras.length; i += 1) {
            const item = preset.kras[i];
            const libRes = await client.query(
              `SELECT id FROM kra_items WHERE LOWER(TRIM(title)) = LOWER(TRIM($1)) LIMIT 1`,
              [item.title],
            );
            await client.query(
              `INSERT INTO kra_template_items (template_id, kra_item_id, item_code, title, description, kpi_metric, weightage, sort_order)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
              [
                templateId,
                libRes.rows[0]?.id ?? null,
                item.itemCode,
                item.title,
                item.description,
                item.kpiMetric,
                item.weightage,
                i + 1,
              ],
            );
          }
        } else {
          for (const item of preset.kras) {
            await client.query(
              `UPDATE kra_template_items kti
               SET kpi_metric = COALESCE(kti.kpi_metric, $1)
               FROM kra_templates kt
               WHERE kti.template_id = kt.id
                 AND kt.template_code = $2
                 AND kti.item_code = $3
                 AND kti.kpi_metric IS NULL`,
              [item.kpiMetric, preset.templateCode, item.itemCode],
            );
          }
        }
      }

      // Sync any unlinked existing template items into the standalone kra_items library
      const unlinkedRes = await client.query(
        `SELECT DISTINCT ON (LOWER(TRIM(kti.title)))
           kti.item_code, kti.title, kt.department, kti.description, kti.kpi_metric, kti.weightage
         FROM kra_template_items kti
         JOIN kra_templates kt ON kt.id = kti.template_id
         WHERE kti.kra_item_id IS NULL
         ORDER BY LOWER(TRIM(kti.title)), kti.id ASC`,
      );
      for (const row of unlinkedRes.rows) {
        const slug = String(row.title)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_|_$/g, '')
          .slice(0, 32);
        const code = `${String(row.item_code || slug || 'kra').slice(0, 42)}_${Math.abs(row.title.length)}`;
        await client.query(
          `INSERT INTO kra_items (item_code, title, department, description, kpi_metric, default_weightage, status, is_predefined)
           VALUES ($1, $2, $3, $4, $5, $6, 'ACTIVE', FALSE)
           ON CONFLICT DO NOTHING`,
          [
            code,
            row.title,
            row.department || 'General',
            row.description || '',
            row.kpi_metric || null,
            row.weightage,
          ],
        );
      }

      await client.query(`
        UPDATE kra_template_items kti
        SET kra_item_id = ki.id
        FROM kra_items ki
        WHERE kti.kra_item_id IS NULL
          AND LOWER(TRIM(kti.title)) = LOWER(TRIM(ki.title))
      `);

      // Remove retired General Employee template and its KRA items if unused
      await client.query(`
        DELETE FROM kra_templates kt
        WHERE kt.template_code = 'tpl_general_employee'
          AND NOT EXISTS (
            SELECT 1 FROM kra_assignments ka WHERE ka.template_id = kt.id
          )
      `);
      await client.query(`
        DELETE FROM kra_items ki
        WHERE ki.item_code IN (
          'kra_general_attendance',
          'kra_general_teamwork',
          'kra_general_communication',
          'kra_general_productivity'
        )
          AND NOT EXISTS (
            SELECT 1 FROM kra_template_items kti WHERE kti.kra_item_id = ki.id
          )
      `);

      // Backfill kpi_metric on existing assignment tasks created before kpi_metric existed
      await client.query(`
        UPDATE kra_assignment_tasks kat
        SET kpi_metric = kti.kpi_metric
        FROM kra_template_items kti
        WHERE kat.source_kra_item_id = kti.id
          AND kat.kpi_metric IS NULL
          AND kti.kpi_metric IS NOT NULL
      `);
    });
  }
}
