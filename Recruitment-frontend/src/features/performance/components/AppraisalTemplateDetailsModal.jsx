import {
  FileSpreadsheet,
  HelpCircle,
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
import styles from "./AppraisalTemplateDetailsModal.module.css";

const ROLE_LABELS = {
  EMPLOYEE: "Employee Only",
  MANAGER: "Manager Only",
  BOTH: "Employee & Manager",
};

function AppraisalTemplateDetailsModal({
  template,
  canEdit = false,
  onClose,
  onEdit,
}) {
  const competencies = template.competencies || [];
  const questions = template.questions || [];
  const compTotal = getTotalWeightage(competencies);
  const compBalanced = compTotal === TARGET_WEIGHTAGE;
  const stageNames = [
    ...(template.includeSelfReview ? ["Self-Review"] : []),
    ...(template.includeManagerReview ? ["Manager Review"] : []),
    ...(template.includeHrReview ? ["HR Approval"] : []),
    ...(template.enablePeer360 ? ["360° Peer Feedback"] : []),
  ];

  return (
    <Modal
      title={template.name}
      subtitle={`${template.templateCode} · ${template.ratingScale?.name || "1–5 Scale"}`}
      icon={FileSpreadsheet}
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
              Edit Template & Rules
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
          {template.predefined ? "Default template" : "Custom template"}
        </span>

        {template.updatedAt ? (
          <span className={styles.updated}>
            Last updated {formatDate(template.updatedAt)}
          </span>
        ) : null}
      </div>

      {template.description ? (
        <p className={styles.description}>{template.description}</p>
      ) : null}

      <div className={styles.summaryGrid}>
        <div className={styles.summaryCard}>
          <span className={styles.summaryIcon}>
            <Percent size={17} />
          </span>
          <div>
            <span className={styles.summaryLabel}>Scoring Split</span>
            <strong>
              {template.kraWeightage}% KRA / {template.competencyWeightage}% Comp
            </strong>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <span className={`${styles.summaryIcon} ${styles.summaryIconGreen}`}>
            <ListChecks size={17} />
          </span>
          <div>
            <span className={styles.summaryLabel}>Competencies</span>
            <strong className={compBalanced ? styles.green : styles.amber}>
              {competencies.length} ({formatWeightage(compTotal)})
            </strong>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <span className={styles.summaryIcon}>
            <HelpCircle size={17} />
          </span>
          <div>
            <span className={styles.summaryLabel}>Open Questions</span>
            <strong>{questions.length}</strong>
          </div>
        </div>
      </div>

      <div className={styles.flowBanner}>
        <strong>Review Workflow:</strong>{" "}
        <span>{stageNames.join(" → ") || "Standard"}</span>
      </div>

      <div className={styles.sectionHeading}>
        <h4>Behavioral Competencies</h4>
      </div>

      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th className={styles.indexColumn}>#</th>
              <th>Competency</th>
              <th className={styles.weightColumn}>Weightage</th>
            </tr>
          </thead>

          <tbody>
            {competencies.length === 0 ? (
              <tr>
                <td colSpan={3} className={styles.emptyCell}>
                  No competencies configured for this template.
                </td>
              </tr>
            ) : (
              competencies.map((comp, index) => (
                <tr key={comp.id}>
                  <td className={styles.indexColumn}>{index + 1}</td>
                  <td>
                    <strong className={styles.itemTitle}>
                      {comp.competencyName}
                    </strong>
                    {comp.description ? (
                      <p className={styles.itemDescription}>
                        {comp.description}
                      </p>
                    ) : null}
                  </td>
                  <td className={styles.weightColumn}>
                    <span className={styles.weightPill}>
                      {formatWeightage(comp.weightage)}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>

          <tfoot>
            <tr>
              <td colSpan={2}>Total competency weightage</td>
              <td className={styles.weightColumn}>
                <strong className={compBalanced ? styles.green : styles.amber}>
                  {formatWeightage(compTotal)}
                </strong>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className={styles.sectionHeading} style={{ marginTop: "18px" }}>
        <h4>Open-Ended Questions</h4>
      </div>

      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th className={styles.indexColumn}>#</th>
              <th>Question</th>
              <th className={styles.roleColumn}>Answered By</th>
              <th className={styles.reqColumn}>Required</th>
            </tr>
          </thead>
          <tbody>
            {questions.length === 0 ? (
              <tr>
                <td colSpan={4} className={styles.emptyCell}>
                  No open-ended questions added.
                </td>
              </tr>
            ) : (
              questions.map((q, index) => (
                <tr key={q.id}>
                  <td className={styles.indexColumn}>{index + 1}</td>
                  <td>
                    <span className={styles.itemTitle}>{q.questionText}</span>
                  </td>
                  <td className={styles.roleColumn}>
                    {ROLE_LABELS[q.targetRole] || q.targetRole}
                  </td>
                  <td className={styles.reqColumn}>
                    {q.isMandatory ? "Yes" : "Optional"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Modal>
  );
}

export default AppraisalTemplateDetailsModal;
