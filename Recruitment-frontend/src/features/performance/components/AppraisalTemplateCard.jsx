import { Eye, FileSpreadsheet, Pencil, Trash2 } from "lucide-react";

import { formatWeightage } from "../data/kraTemplates";
import buttonStyles from "./Buttons.module.css";
import styles from "./AppraisalTemplateCard.module.css";

const PREVIEW_LIMIT = 3;

function AppraisalTemplateCard({
  template,
  canManage = false,
  onView,
  onEdit,
  onDelete,
}) {
  const compList = template.competencies || [];
  const previewComps = compList.slice(0, PREVIEW_LIMIT);
  const remainingComps = compList.length - previewComps.length;
  const stageNames = [
    ...(template.includeSelfReview ? ["Self"] : []),
    ...(template.includeManagerReview ? ["Manager"] : []),
    ...(template.includeHrReview ? ["HR"] : []),
    ...(template.enablePeer360 ? ["360°"] : []),
  ];

  return (
    <article className={styles.card}>
      <div className={styles.topRow}>
        <span className={styles.iconTile}>
          <FileSpreadsheet size={18} />
        </span>

        <span
          className={`${styles.badge} ${
            template.predefined ? styles.predefinedBadge : styles.customBadge
          }`}
        >
          {template.predefined ? "Default" : "Custom"}
        </span>
      </div>

      <h3 className={styles.name}>{template.name}</h3>
      <p className={styles.subline}>
        {template.templateCode} · {template.ratingScale?.name || "1–5 Scale"}
      </p>

      {template.description ? (
        <p className={styles.description}>{template.description}</p>
      ) : (
        <p className={`${styles.description} ${styles.mutedDescription}`}>
          Structured KRA and competency evaluation.
        </p>
      )}

      <div className={styles.stats}>
        <div className={styles.stat}>
          <span>KRA Weight</span>
          <strong>{template.kraWeightage}%</strong>
        </div>

        <div className={styles.stat}>
          <span>Competency</span>
          <strong>{template.competencyWeightage}%</strong>
        </div>
      </div>

      <div className={styles.splitTrack} aria-hidden="true">
        <span
          className={styles.splitKra}
          style={{ width: `${Math.min(Math.max(template.kraWeightage, 0), 100)}%` }}
        />
        <span
          className={styles.splitComp}
          style={{
            width: `${Math.min(Math.max(template.competencyWeightage, 0), 100)}%`,
          }}
        />
      </div>

      {previewComps.length > 0 ? (
        <ul className={styles.previewList}>
          {previewComps.map((comp) => (
            <li key={comp.id}>
              <span>{comp.competencyName}</span>
              <strong>{formatWeightage(comp.weightage)}</strong>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.emptyPreview}>No competencies configured yet.</p>
      )}

      {remainingComps > 0 ? (
        <p className={styles.more}>
          + {remainingComps} more competenc
          {remainingComps === 1 ? "y" : "ies"}
        </p>
      ) : null}

      <div className={styles.metaRow}>
        <span className={`${styles.pill} ${styles.pillGreen}`}>
          Flow: {stageNames.join(" → ") || "Standard"}
        </span>
        <span className={styles.pill}>
          {template.questions?.length || 0} Question
          {(template.questions?.length || 0) === 1 ? "" : "s"}
        </span>
      </div>

      <div className={styles.footer}>
        <button
          type="button"
          className={`${buttonStyles.button} ${buttonStyles.secondary} ${styles.viewButton}`}
          onClick={() => onView(template)}
        >
          <Eye size={15} />
          View Details
        </button>

        {canManage ? (
          <>
            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.secondary} ${buttonStyles.iconOnly}`}
              onClick={() => onEdit(template)}
              aria-label={`Edit ${template.name}`}
              title="Edit template & rules"
            >
              <Pencil size={15} />
            </button>

            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.danger} ${buttonStyles.iconOnly}`}
              onClick={() => onDelete(template)}
              disabled={template.predefined}
              aria-label={`Delete ${template.name}`}
              title={
                template.predefined
                  ? "Default template cannot be deleted"
                  : "Delete template"
              }
            >
              <Trash2 size={15} />
            </button>
          </>
        ) : null}
      </div>
    </article>
  );
}

export default AppraisalTemplateCard;
