import {
  CalendarClock,
  Layers,
  ListChecks,
  Pencil,
  Percent,
} from "lucide-react";

import {
  formatDate,
  formatWeightage,
  getTotalWeightage,
  TARGET_WEIGHTAGE,
} from "../data/kraTemplates";
import buttonStyles from "./Buttons.module.css";
import Modal from "./Modal";
import styles from "./TemplateDetailsModal.module.css";

function TemplateDetailsModal({
  template,
  canEdit = false,
  onClose,
  onEdit,
}) {
  const total = getTotalWeightage(template.kras);
  const isBalanced = total === TARGET_WEIGHTAGE;

  return (
    <Modal
      title={template.name}
      subtitle={`${template.role || template.designationTitle || template.department} · ${template.kras.length} KRA task${
        template.kras.length === 1 ? "" : "s"
      }`}
      icon={Layers}
      size="large"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className={`${buttonStyles.button} ${buttonStyles.secondary}`}
            onClick={onClose}
          >
            Close
          </button>

          {canEdit ? (
            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.primary}`}
              onClick={() => onEdit(template)}
            >
              <Pencil size={15} />
              Edit Template
            </button>
          ) : null}
        </>
      }
    >
      <div className={styles.metaRow}>
        <span
          className={`${styles.badge} ${
            template.predefined ? styles.predefinedBadge : styles.customBadge
          }`}
        >
          {template.predefined ? "Predefined template" : "Custom template"}
        </span>

        <span className={styles.updated}>
          Last updated {formatDate(template.updatedAt)}
        </span>
      </div>

      {template.description ? (
        <p className={styles.description}>{template.description}</p>
      ) : null}

      <div className={styles.summaryGrid}>
        <div className={styles.summaryCard}>
          <span className={styles.summaryIcon}>
            <ListChecks size={17} />
          </span>
          <div>
            <span className={styles.summaryLabel}>KRA tasks</span>
            <strong>{template.kras.length}</strong>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <span className={`${styles.summaryIcon} ${styles.summaryIconGreen}`}>
            <Percent size={17} />
          </span>
          <div>
            <span className={styles.summaryLabel}>Total weightage</span>
            <strong className={isBalanced ? styles.green : styles.amber}>
              {formatWeightage(total)}
            </strong>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <span className={styles.summaryIcon}>
            <CalendarClock size={17} />
          </span>
          <div>
            <span className={styles.summaryLabel}>Created</span>
            <strong className={styles.dateValue}>
              {formatDate(template.createdAt)}
            </strong>
          </div>
        </div>
      </div>

      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th className={styles.indexColumn}>#</th>
              <th>KRA / Task</th>
              <th className={styles.weightColumn}>Weightage</th>
            </tr>
          </thead>

          <tbody>
            {template.kras.length === 0 ? (
              <tr>
                <td colSpan={3} className={styles.emptyCell}>
                  This template has no KRA tasks yet.
                </td>
              </tr>
            ) : (
              template.kras.map((kra, index) => (
                <tr key={kra.id}>
                  <td className={styles.indexColumn}>{index + 1}</td>
                  <td>
                    <strong className={styles.kraTitle}>{kra.title}</strong>
                    {kra.kpiMetric ? (
                      <p className={styles.kraDescription}>
                        <strong>KPI Metric:</strong> {kra.kpiMetric}
                      </p>
                    ) : null}
                    {kra.description ? (
                      <p className={styles.kraDescription}>{kra.description}</p>
                    ) : null}
                  </td>
                  <td className={styles.weightColumn}>
                    <span className={styles.weightPill}>
                      {formatWeightage(kra.weightage)}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>

          <tfoot>
            <tr>
              <td colSpan={2}>Total weightage</td>
              <td className={styles.weightColumn}>
                <strong className={isBalanced ? styles.green : styles.amber}>
                  {formatWeightage(total)}
                </strong>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {isBalanced ? (
        <p className={styles.balanceNote}>
          Weightages are balanced at 100% and ready to be assigned to employees.
        </p>
      ) : (
        <p className={`${styles.balanceNote} ${styles.balanceWarning}`}>
          Total weightage is {formatWeightage(total)}. Edit this template so the
          KRAs add up to exactly 100%.
        </p>
      )}
    </Modal>
  );
}

export default TemplateDetailsModal;
