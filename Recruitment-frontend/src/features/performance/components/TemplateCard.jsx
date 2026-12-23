import { Briefcase, Eye, Layers, Pencil, Trash2 } from "lucide-react";

import {
  formatWeightage,
  getTotalWeightage,
  TARGET_WEIGHTAGE,
} from "../data/kraTemplates";
import buttonStyles from "./Buttons.module.css";
import styles from "./TemplateCard.module.css";

const PREVIEW_LIMIT = 3;

function TemplateCard({
  template,
  canManage = false,
  onView,
  onEdit,
  onDelete,
}) {
  const total = getTotalWeightage(template.kras);
  const isBalanced = total === TARGET_WEIGHTAGE;
  const preview = template.kras.slice(0, PREVIEW_LIMIT);
  const remaining = template.kras.length - preview.length;

  return (
    <article className={styles.card}>
      <div className={styles.topRow}>
        <span className={styles.iconTile}>
          <Layers size={18} />
        </span>

        <span
          className={`${styles.badge} ${
            template.predefined ? styles.predefinedBadge : styles.customBadge
          }`}
        >
          {template.predefined ? "Predefined" : "Custom"}
        </span>
      </div>

      <h3 className={styles.name}>{template.name}</h3>

      <p className={styles.department}>
        <Briefcase size={14} />
        {template.role || template.designationTitle || template.department}
      </p>

      {template.description ? (
        <p className={styles.description}>{template.description}</p>
      ) : (
        <p className={`${styles.description} ${styles.mutedDescription}`}>
          No description added for this template.
        </p>
      )}

      <div className={styles.stats}>
        <div className={styles.stat}>
          <span>KRA tasks</span>
          <strong>{template.kras.length}</strong>
        </div>

        <div className={styles.stat}>
          <span>Total weightage</span>
          <strong className={isBalanced ? styles.balanced : styles.unbalanced}>
            {formatWeightage(total)}
          </strong>
        </div>
      </div>

      <div className={styles.weightTrack} aria-hidden="true">
        <span
          className={isBalanced ? styles.weightFill : styles.weightFillWarning}
          style={{ width: `${Math.min(Math.max(total, 0), 100)}%` }}
        />
      </div>

      {preview.length > 0 ? (
        <ul className={styles.previewList}>
          {preview.map((kra) => (
            <li key={kra.id}>
              <span>{kra.title}</span>
              <strong>{formatWeightage(kra.weightage)}</strong>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.emptyPreview}>No KRA tasks added yet.</p>
      )}

      {remaining > 0 ? (
        <p className={styles.more}>
          + {remaining} more KRA task{remaining === 1 ? "" : "s"}
        </p>
      ) : null}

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
              title="Edit template"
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
                  ? "Predefined templates cannot be deleted"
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

export default TemplateCard;
