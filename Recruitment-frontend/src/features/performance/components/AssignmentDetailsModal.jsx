import { useMemo, useState } from "react";
import {
  CheckCircle2,
  CircleAlert,
  History,
  Info,
  Lock,
  Pencil,
  Save,
  Send,
  UserCheck,
} from "lucide-react";

import { formatDate, formatWeightage } from "../data/kraTemplates";
import { formatAssignmentStatus } from "../utils/performanceLabels";
import { getKraAssignmentPermissions } from "../utils/performancePermissions";
import {
  getApiErrorMessage,
  updateKraAssignmentStatus,
  updateKraAssignmentTargets,
  updateKraTaskProgress,
} from "../services/performanceApi";
import buttonStyles from "./Buttons.module.css";
import Modal from "./Modal";
import styles from "./AssignmentDetailsModal.module.css";

function TargetAuditTrailList({ auditTrail = [] }) {
  if (!auditTrail.length) return null;

  return (
    <div className={styles.auditPanel}>
      <h4 className={styles.auditTitle}>
        <History size={15} />
        KPI &amp; Target Audit History ({auditTrail.length})
      </h4>
      <div className={styles.auditList}>
        {auditTrail.map((entry) => (
          <div key={entry.id} className={styles.auditEntry}>
            <div className={styles.auditEntryTop}>
              <strong>{entry.taskTitle}</strong>
              <span className={styles.auditEntryMeta}>
                Updated by {entry.changedByName || "HR / Admin"}
                {entry.changedByCode ? ` (${entry.changedByCode})` : ""} ·{" "}
                {formatDate(entry.createdAt)} · Stage:{" "}
                {formatAssignmentStatus(entry.assignmentStatusSnapshot)}
              </span>
            </div>
            {entry.previousKpiMetric !== entry.newKpiMetric ? (
              <div className={styles.auditDiff}>
                <strong>KPI / Metric:</strong>{" "}
                {entry.previousKpiMetric || "—"} →{" "}
                {entry.newKpiMetric || "—"}
              </div>
            ) : null}
            {entry.previousTargetValue !== entry.newTargetValue ? (
              <div className={styles.auditDiff}>
                <strong>Specific Target:</strong>{" "}
                {entry.previousTargetValue || "—"} →{" "}
                {entry.newTargetValue || "—"}
              </div>
            ) : null}
            {entry.changeReason ? (
              <div className={styles.auditEntryMeta}>
                Reason: {entry.changeReason}
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

function AssignmentDetailsModal({
  assignment,
  templates = [],
  currentUser,
  onClose,
  onUpdated,
}) {
  const perms = getKraAssignmentPermissions(assignment, currentUser);
  const {
    isHrOrAdmin,
    isFrozen,
    canEditTargetFields,
    canUpdateAssignedTargets,
    canEditEmployeeFields,
    canEditReviewerFields,
    canSaveTask,
    canAcknowledge,
    canSubmitForReview,
    canMarkReviewed,
    canLockGoals,
    canMarkCompleted,
    canCancel,
    hasAnyWorkflowAction,
  } = perms;

  const assignedTemplate = useMemo(
    () =>
      templates.find((tpl) => Number(tpl.id) === Number(assignment.templateId)),
    [templates, assignment.templateId],
  );

  const [taskDrafts, setTaskDrafts] = useState(() =>
    Object.fromEntries(
      (assignment.tasks || []).map((t) => {
        const matchedTplKra = (assignedTemplate?.kras || []).find(
          (k) =>
            Number(k.id) === Number(t.sourceKraItemId) ||
            k.title?.trim().toLowerCase() === t.title?.trim().toLowerCase(),
        );
        return [
          t.id,
          {
            progressPercent: String(t.progressPercent ?? 0),
            status: t.status || "PENDING",
            kpiMetric: t.kpiMetric || matchedTplKra?.kpiMetric || "",
            targetValue: t.targetValue || "",
            selfComments: t.selfComments || "",
            managerRating:
              t.managerRating !== null && t.managerRating !== undefined
                ? String(t.managerRating)
                : "",
            managerComments: t.managerComments || "",
          },
        ];
      }),
    ),
  );
  const [busyTaskId, setBusyTaskId] = useState(null);
  const [busyStatus, setBusyStatus] = useState(false);
  const [modalError, setModalError] = useState("");

  const updateDraft = (taskId, field, value) => {
    setTaskDrafts((prev) => ({
      ...prev,
      [taskId]: {
        ...prev[taskId],
        [field]: value,
      },
    }));
  };

  const isHrTargetUpdate = canUpdateAssignedTargets;
  const canSaveProgressOrReview = canEditEmployeeFields || canEditReviewerFields;

  const handleUpdateTargets = async (taskId) => {
    const draft = taskDrafts[taskId];
    if (!draft || !isHrTargetUpdate) return;

    setBusyTaskId(taskId);
    setModalError("");
    try {
      const updated = await updateKraAssignmentTargets(assignment.id, {
        tasks: [
          {
            taskId,
            kpiMetric: (draft.kpiMetric ?? "").trim(),
            targetValue: (draft.targetValue ?? "").trim(),
          },
        ],
      });
      onUpdated(updated, "Assigned KPI/Metric & Specific Target updated.");
    } catch (err) {
      setModalError(
        getApiErrorMessage(err, "Unable to update assigned KPI/Metric and target."),
      );
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleSaveTask = async (taskId) => {
    const draft = taskDrafts[taskId];
    if (!draft || !canSaveTask) return;

    setBusyTaskId(taskId);
    setModalError("");
    try {
      const payload = {};
      if (canEditEmployeeFields) {
        payload.progressPercent = Number(draft.progressPercent);
        payload.status = draft.status;
        payload.selfComments = draft.selfComments;
      }
      if (canEditTargetFields && !isHrTargetUpdate) {
        payload.kpiMetric = draft.kpiMetric;
        payload.targetValue = draft.targetValue;
      }
      if (canEditReviewerFields) {
        payload.managerComments = draft.managerComments;
        payload.managerRating =
          draft.managerRating !== "" ? Number(draft.managerRating) : null;
      }
      const updated = await updateKraTaskProgress(
        assignment.id,
        taskId,
        payload,
      );
      onUpdated(updated, "Goal progress saved.");
    } catch (err) {
      setModalError(getApiErrorMessage(err, "Unable to update goal."));
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleStatusChange = async (nextStatus) => {
    setBusyStatus(true);
    setModalError("");
    try {
      const updated = await updateKraAssignmentStatus(assignment.id, {
        status: nextStatus,
      });
      onUpdated(
        updated,
        `Goals updated to "${formatAssignmentStatus(nextStatus)}".`,
      );
    } catch (err) {
      setModalError(
        getApiErrorMessage(err, "Unable to update goal status."),
      );
    } finally {
      setBusyStatus(false);
    }
  };

  return (
    <Modal
      title={`${assignment.assignmentCode} · ${assignment.templateName}`}
      subtitle={`${assignment.employeeName} (${assignment.employeeCode}) · ${assignment.reviewCycle}`}
      icon={UserCheck}
      size="large"
      onClose={onClose}
      footer={
        <button
          type="button"
          className={`${buttonStyles.button} ${buttonStyles.secondary}`}
          onClick={onClose}
        >
          Close
        </button>
      }
    >
      {modalError ? (
        <div className={styles.errorNotice} role="alert">
          <CircleAlert size={16} />
          <span>{modalError}</span>
        </div>
      ) : null}

      <div className={styles.detailSummary}>
        <div className={styles.detailCard}>
          <span>Overall Goal Progress</span>
          <strong>
            {assignment.overallProgress}% ({assignment.completedTasks} of{" "}
            {assignment.totalTasks} completed)
          </strong>
        </div>

        <div className={styles.detailCard}>
          <span>Current Status</span>
          <strong>{formatAssignmentStatus(assignment.status)}</strong>
        </div>

        <div className={styles.detailCard}>
          <span>Review Window &amp; Due</span>
          <strong>
            {formatDate(assignment.periodStart)} –{" "}
            {formatDate(assignment.dueDate)}
          </strong>
        </div>
      </div>

      {canAcknowledge ? (
        <div className={styles.guideBanner}>
          <Info size={16} className={styles.guideIcon} />
          <span>
            Review your targets below, then click{" "}
            <strong>Acknowledge Goals</strong> to confirm you understand your
            KRAs for this period.
          </span>
        </div>
      ) : null}

      <div className={styles.taskList}>
        {(assignment.tasks || []).map((task, idx) => {
          const draft = taskDrafts[task.id] || {};
          return (
            <div key={task.id} className={styles.taskItem}>
              <div className={styles.taskHeader}>
                <div className={styles.taskHeaderLeft}>
                  <span className={styles.taskIndex}>{idx + 1}</span>
                  <div>
                    <h4 className={styles.taskTitle}>{task.title}</h4>
                    {task.description ? (
                      <p className={styles.taskDesc}>{task.description}</p>
                    ) : null}
                  </div>
                </div>
                <div className={styles.taskHeaderMeta}>
                  <span className={styles.weightPill}>
                    Weight: {formatWeightage(task.weightage)}
                  </span>
                </div>
              </div>

              <div className={styles.taskBody}>
                <div className={styles.formGrid}>
                  <div className={styles.field}>
                    <label>KPI / Metric</label>
                    <input
                      type="text"
                      disabled={!canEditTargetFields}
                      value={draft.kpiMetric ?? ""}
                      onChange={(e) =>
                        updateDraft(task.id, "kpiMetric", e.target.value)
                      }
                      placeholder={
                        canEditTargetFields
                          ? "e.g. 99.9% uptime, <200ms"
                          : "Defined in template"
                      }
                    />
                  </div>

                  <div className={styles.field}>
                    <label>Specific Target</label>
                    <input
                      type="text"
                      disabled={!canEditTargetFields}
                      value={draft.targetValue ?? ""}
                      onChange={(e) =>
                        updateDraft(task.id, "targetValue", e.target.value)
                      }
                      placeholder={
                        canEditTargetFields
                          ? "Optional custom target for this employee..."
                          : "No custom target set"
                      }
                    />
                  </div>
                </div>

                {isHrTargetUpdate ? (
                  <div className={styles.targetUpdateRow}>
                    <span className={styles.secondaryText}>
                      Update assigned KPI/Metric or Specific Target (employee
                      progress stays intact).
                    </span>
                    <button
                      type="button"
                      className={`${buttonStyles.button} ${buttonStyles.primary} ${styles.taskSaveBtn}`}
                      disabled={busyTaskId === task.id}
                      onClick={() => handleUpdateTargets(task.id)}
                    >
                      <Pencil size={14} />
                      {busyTaskId === task.id ? "Updating..." : "Update"}
                    </button>
                  </div>
                ) : null}

                <div className={styles.taskMetricsGrid}>
                  <div className={styles.field}>
                    <label>Goal Status</label>
                    <select
                      value={draft.status || "PENDING"}
                      disabled={!canEditEmployeeFields}
                      onChange={(e) =>
                        updateDraft(task.id, "status", e.target.value)
                      }
                    >
                      <option value="PENDING">Not Started</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="COMPLETED">Completed</option>
                    </select>
                  </div>

                  <div className={styles.field}>
                    <label>Progress %</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      disabled={!canEditEmployeeFields}
                      value={draft.progressPercent ?? "0"}
                      onChange={(e) =>
                        updateDraft(task.id, "progressPercent", e.target.value)
                      }
                    />
                  </div>

                  {canEditReviewerFields ? (
                    <div className={styles.field}>
                      <label>Check-in Score (0–10)</label>
                      <input
                        type="number"
                        min="0"
                        max="10"
                        step="0.5"
                        value={draft.managerRating ?? ""}
                        onChange={(e) =>
                          updateDraft(task.id, "managerRating", e.target.value)
                        }
                        placeholder="0–10"
                      />
                    </div>
                  ) : (
                    <div className={styles.field}>
                      <label>Check-in Score</label>
                      <input
                        type="text"
                        disabled
                        value={
                          task.managerRating !== null &&
                          task.managerRating !== undefined
                            ? `${task.managerRating} / 10`
                            : "Not rated yet"
                        }
                      />
                    </div>
                  )}
                </div>

                <div className={styles.formGrid}>
                  <div className={styles.field}>
                    <label>Employee Progress Notes</label>
                    <input
                      type="text"
                      disabled={!canEditEmployeeFields}
                      value={draft.selfComments ?? ""}
                      onChange={(e) =>
                        updateDraft(task.id, "selfComments", e.target.value)
                      }
                      placeholder={
                        canEditEmployeeFields
                          ? "Milestones, updates, or blockers..."
                          : "Updated by assigned employee"
                      }
                    />
                  </div>

                  <div className={styles.field}>
                    <label>Manager Feedback</label>
                    <input
                      type="text"
                      disabled={!canEditReviewerFields}
                      value={
                        canEditReviewerFields
                          ? draft.managerComments ?? ""
                          : task.managerComments || "No manager feedback yet"
                      }
                      onChange={(e) =>
                        updateDraft(task.id, "managerComments", e.target.value)
                      }
                      placeholder={
                        canEditReviewerFields ? "Manager check-in notes..." : ""
                      }
                    />
                  </div>
                </div>

                {canSaveProgressOrReview ? (
                  <div className={styles.taskFooter}>
                    <span className={styles.secondaryText}>
                      Save changes for this goal before closing.
                    </span>
                    <button
                      type="button"
                      className={`${buttonStyles.button} ${buttonStyles.primary} ${styles.taskSaveBtn}`}
                      disabled={busyTaskId === task.id}
                      onClick={() => handleSaveTask(task.id)}
                    >
                      <Save size={14} />
                      {busyTaskId === task.id ? "Saving..." : "Save Goal"}
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {!isFrozen && hasAnyWorkflowAction ? (
        <div className={styles.workflowPanel}>
          <div className={styles.workflowHeader}>
            <div>
              <h4 className={styles.workflowTitle}>Workflow Actions</h4>
              <p className={styles.workflowHint}>
                Current status:{" "}
                <strong>{formatAssignmentStatus(assignment.status)}</strong> —
                choose the next step for these goals.
              </p>
            </div>
          </div>

          <div className={styles.statusActions}>
            {canAcknowledge ? (
              <button
                type="button"
                className={`${buttonStyles.button} ${buttonStyles.primary}`}
                disabled={busyStatus}
                onClick={() => handleStatusChange("ACKNOWLEDGED")}
              >
                <CheckCircle2 size={15} />
                Acknowledge Goals
              </button>
            ) : null}

            {canSubmitForReview ? (
              <button
                type="button"
                className={`${buttonStyles.button} ${buttonStyles.secondary}`}
                disabled={busyStatus}
                onClick={() => handleStatusChange("SUBMITTED")}
              >
                <Send size={14} />
                Submit for Review
              </button>
            ) : null}

            {canMarkReviewed ? (
              <button
                type="button"
                className={`${buttonStyles.button} ${buttonStyles.secondary}`}
                disabled={busyStatus}
                onClick={() => handleStatusChange("REVIEWED")}
              >
                Mark Reviewed
              </button>
            ) : null}

            {canLockGoals ? (
              <button
                type="button"
                className={`${buttonStyles.button} ${buttonStyles.secondary}`}
                disabled={busyStatus}
                onClick={() => handleStatusChange("LOCKED")}
              >
                <Lock size={14} />
                Lock Goals
              </button>
            ) : null}

            {canMarkCompleted ? (
              <button
                type="button"
                className={`${buttonStyles.button} ${buttonStyles.primary}`}
                disabled={busyStatus}
                onClick={() => handleStatusChange("COMPLETED")}
              >
                <CheckCircle2 size={15} />
                Mark Completed
              </button>
            ) : null}

            {canCancel ? (
              <button
                type="button"
                className={`${buttonStyles.button} ${buttonStyles.danger} ${styles.workflowCancelBtn}`}
                disabled={busyStatus}
                onClick={() => handleStatusChange("CANCELLED")}
              >
                Cancel Assignment
              </button>
            ) : null}
          </div>
        </div>
      ) : isHrOrAdmin && canMarkCompleted ? (
        <div className={styles.workflowPanel}>
          <div className={styles.workflowHeader}>
            <div>
              <h4 className={styles.workflowTitle}>Workflow Actions</h4>
              <p className={styles.workflowHint}>
                Goals are locked ({formatAssignmentStatus(assignment.status)}).
                HR Admin can finalize them as completed.
              </p>
            </div>
          </div>
          <div className={styles.statusActions}>
            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.primary}`}
              disabled={busyStatus}
              onClick={() => handleStatusChange("COMPLETED")}
            >
              <CheckCircle2 size={15} />
              Mark Completed
            </button>
          </div>
        </div>
      ) : null}

      <TargetAuditTrailList auditTrail={assignment.targetAuditTrail} />
    </Modal>
  );
}

export default AssignmentDetailsModal;
