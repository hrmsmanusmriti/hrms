import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import {
  CheckCircle2,
  CircleAlert,
  CircleCheckBig,
  Clock3,
  Eye,
  History,
  Info,
  Lock,
  Pencil,
  Plus,
  Save,
  Search,
  Send,
  Trash2,
  TrendingUp,
  UserCheck,
  X,
} from "lucide-react";

import { formatDate, formatWeightage } from "../data/kraTemplates";
import {
  formatAssignmentStatus,
  formatRoleLabel,
} from "../utils/performanceLabels";
import {
  canAssignKra,
  getKraAssignmentPermissions,
  isDeptManagerUser,
  isHrOrAdminUser,
} from "../utils/performancePermissions";
import {
  createKraAssignments,
  deleteKraAssignment,
  fetchAssignableEmployees,
  fetchKraAssignments,
  fetchKraTemplates,
  getApiErrorMessage,
  updateKraAssignmentStatus,
  updateKraAssignmentTargets,
  updateKraTaskProgress,
} from "../services/performanceApi";
import buttonStyles from "../components/Buttons.module.css";
import ConfirmDialog from "../components/ConfirmDialog";
import Modal from "../components/Modal";
import PerformanceHeader from "../components/PerformanceHeader";
import styles from "./KraAssignments.module.css";

const ASSIGNMENT_STATUSES = [
  "ASSIGNED",
  "ACKNOWLEDGED",
  "IN_PROGRESS",
  "SUBMITTED",
  "REVIEWED",
  "LOCKED",
  "COMPLETED",
  "CANCELLED",
];

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function plusDaysIso(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function AssignKraModal({ templates, employees, onClose, onCreated }) {
  const balancedTemplates = useMemo(
    () => templates.filter((tpl) => tpl.isBalanced && tpl.status !== "ARCHIVED"),
    [templates],
  );

  const [templateId, setTemplateId] = useState(
    balancedTemplates[0]?.id ? String(balancedTemplates[0].id) : "",
  );
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState([]);
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [reviewerEmployeeId, setReviewerEmployeeId] = useState("");
  const [reviewCycle, setReviewCycle] = useState("Q4-2026");
  const [periodStart, setPeriodStart] = useState(todayIso);
  const [periodEnd, setPeriodEnd] = useState(() => plusDaysIso(90));
  const [dueDate, setDueDate] = useState(() => plusDaysIso(75));
  const [hrRemarks, setHrRemarks] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");


  const roles = useMemo(
    () =>
      [...new Set(employees.map((e) => e.designationTitle))]
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b)),
    [employees],
  );


  const filteredEmployees = useMemo(() => {
    const q = employeeSearch.trim().toLowerCase();
    return employees.filter((emp) => {
      if (roleFilter !== "all" && emp.designationTitle !== roleFilter) {
        return false;
      }
      if (!q) return true;
      return [
        emp.fullName,
        emp.employeeCode,
        emp.email,
        emp.designationTitle,
        emp.departmentName,
        formatRoleLabel(emp.roleCode),
      ].some((v) => String(v || "").toLowerCase().includes(q));
    });
  }, [employees, employeeSearch, roleFilter]);

  const toggleEmployee = (empId) => {
    setSelectedEmployeeIds((prev) =>
      prev.includes(empId)
        ? prev.filter((id) => id !== empId)
        : [...prev, empId],
    );
  };

  const selectAllVisible = () => {
    const visibleIds = filteredEmployees.map((e) => e.id);
    setSelectedEmployeeIds((prev) => [...new Set([...prev, ...visibleIds])]);
  };

  const clearSelection = () => {
    setSelectedEmployeeIds([]);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");

    if (!templateId) {
      setFormError("Step 1: Please choose a KRA template.");
      return;
    }
    if (selectedEmployeeIds.length === 0) {
      setFormError("Step 2: Please select at least one employee or manager.");
      return;
    }
    setSaving(true);
    try {
      const result = await createKraAssignments({
        templateId: Number(templateId),
        employeeIds: selectedEmployeeIds,
        reviewerEmployeeId: reviewerEmployeeId
          ? Number(reviewerEmployeeId)
          : null,
        reviewCycle: reviewCycle.trim(),
        periodStart,
        periodEnd,
        dueDate,
        hrRemarks: hrRemarks.trim() || undefined,
      });
      onCreated(result);
    } catch (err) {
      setFormError(getApiErrorMessage(err, "Unable to create KRA assignment."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Assign KRA Goals to Team"
      subtitle="Follow the 2 simple steps below to assign measurable goals for a review period."
      icon={UserCheck}
      size="large"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className={`${buttonStyles.button} ${buttonStyles.secondary}`}
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="submit"
            form="assign-kra-form"
            className={`${buttonStyles.button} ${buttonStyles.primary}`}
            disabled={saving}
          >
            <Plus size={15} />
            {saving
              ? "Assigning..."
              : `Assign to ${selectedEmployeeIds.length || 0} Employee${selectedEmployeeIds.length === 1 ? "" : "s"}`}
          </button>
        </>
      }
    >
      <form id="assign-kra-form" onSubmit={handleSubmit}>
        <div className={styles.guideBanner}>
          <Info size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
          <span>
            Each selected employee receives their own goal copy for the chosen
            dates. Later, when an Appraisal Cycle starts, these goals are pulled
            in automatically.
          </span>
        </div>

        {formError ? (
          <div className={styles.errorNotice} role="alert">
            <CircleAlert size={16} />
            <span>{formError}</span>
          </div>
        ) : null}

        <div className={styles.stepSection}>
          <div className={styles.stepHeader}>
            <div className={styles.stepTitleRow}>
              <span className={styles.stepNumber}>1</span>
              <div>
                <h3 className={styles.stepTitle}>
                  Choose Template & Goal Period
                </h3>
                <p className={styles.stepHint}>
                  Pick a 100%-balanced KRA template and set the date window.
                </p>
              </div>
            </div>
          </div>

          <div className={styles.formGrid}>
            <div className={styles.field}>
              <label htmlFor="assign-template">KRA Template *</label>
              <select
                id="assign-template"
                value={templateId}
                onChange={(e) => setTemplateId(e.target.value)}
              >
                <option value="">Select template</option>
                {balancedTemplates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name} ({tpl.role || tpl.department} · {tpl.kraCount} KRAs)
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.field}>
              <label htmlFor="assign-cycle">Period / Cycle Label *</label>
              <input
                id="assign-cycle"
                type="text"
                value={reviewCycle}
                onChange={(e) => setReviewCycle(e.target.value)}
                placeholder="e.g. H2-2026 or Q4-2026"
                maxLength={60}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="assign-start">Goal Start Date *</label>
              <input
                id="assign-start"
                type="date"
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="assign-end">Goal End Date *</label>
              <input
                id="assign-end"
                type="date"
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="assign-due">Check-in / Submission Due Date *</label>
              <input
                id="assign-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="assign-reviewer">
                Reviewer (optional override)
              </label>
              <select
                id="assign-reviewer"
                value={reviewerEmployeeId}
                onChange={(e) => setReviewerEmployeeId(e.target.value)}
              >
                <option value="">
                  Auto-assign Reporting Manager (Recommended)
                </option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName} ({formatRoleLabel(emp.roleCode)})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className={styles.stepSection}>
          <div className={styles.stepHeader}>
            <div className={styles.stepTitleRow}>
              <span className={styles.stepNumber}>2</span>
              <div>
                <h3 className={styles.stepTitle}>
                  Select Employees / Managers ({selectedEmployeeIds.length}{" "}
                  selected)
                </h3>
                <p className={styles.stepHint}>
                  Filter by job role or name, then tick everyone who should
                  receive this template.
                </p>
              </div>
            </div>
          </div>

          <div className={styles.pickerToolbar}>
            <div className={styles.field} style={{ flex: "1 1 200px" }}>
              <input
                id="assign-emp-search"
                type="search"
                value={employeeSearch}
                onChange={(e) => setEmployeeSearch(e.target.value)}
                placeholder="Search by name, code, or role..."
              />
            </div>

            <div className={styles.field} style={{ minWidth: "160px" }}>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                aria-label="Filter by role"
              >
                <option value="all">All roles</option>
                {roles.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.pickerActions}>
              <button
                type="button"
                className={`${buttonStyles.button} ${buttonStyles.secondary}`}
                onClick={selectAllVisible}
                disabled={filteredEmployees.length === 0}
              >
                Select All ({filteredEmployees.length})
              </button>
              <button
                type="button"
                className={`${buttonStyles.button} ${buttonStyles.ghost}`}
                onClick={clearSelection}
                disabled={selectedEmployeeIds.length === 0}
              >
                Clear
              </button>
            </div>
          </div>

          <div className={styles.employeePicker}>
            {filteredEmployees.length === 0 ? (
              <div className={styles.secondaryText} style={{ padding: "8px" }}>
                No active employees match your filter.
              </div>
            ) : (
              filteredEmployees.map((emp) => (
                <label key={emp.id} className={styles.employeeOption}>
                  <input
                    type="checkbox"
                    checked={selectedEmployeeIds.includes(emp.id)}
                    onChange={() => toggleEmployee(emp.id)}
                  />
                  <span className={styles.employeeOptionName}>
                    {emp.fullName} ({emp.employeeCode})
                  </span>
                  <span className={styles.employeeOptionMeta}>
                    {emp.designationTitle || emp.departmentName} ·{" "}
                    {formatRoleLabel(emp.roleCode)}
                  </span>
                </label>
              ))
            )}
          </div>
        </div>

        <div className={styles.field}>
          <label htmlFor="assign-remarks">Instructions / Notes (optional)</label>
          <textarea
            id="assign-remarks"
            rows={2}
            value={hrRemarks}
            onChange={(e) => setHrRemarks(e.target.value)}
            placeholder="Any helpful context for the employee or manager..."
          />
        </div>
      </form>
    </Modal>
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
    () => templates.find((tpl) => Number(tpl.id) === Number(assignment.templateId)),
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
        if (draft.managerRating !== "") {
          payload.managerRating = Number(draft.managerRating);
        } else {
          payload.managerRating = null;
        }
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
          <span>Review Window & Due</span>
          <strong>
            {formatDate(assignment.periodStart)} – {formatDate(assignment.dueDate)}
          </strong>
        </div>
      </div>

      {canAcknowledge ? (
        <div className={styles.guideBanner}>
          <Info size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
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

function KraAssignments() {
  const currentUser = useSelector((state) => state.auth.user);
  const isHrOrAdmin = isHrOrAdminUser(currentUser);
  const canAssign = canAssignKra(currentUser);
  const canManageTeam = isHrOrAdmin || isDeptManagerUser(currentUser);

  const [assignments, setAssignments] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [templateFilter, setTemplateFilter] = useState("");

  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const requests = [
      fetchKraAssignments(),
      canManageTeam ? fetchKraTemplates() : Promise.resolve([]),
      canAssign ? fetchAssignableEmployees() : Promise.resolve([]),
    ];

    Promise.all(requests)
      .then(([assignData, tplData, empData]) => {
        if (!cancelled) {
          setAssignments(assignData);
          setTemplates(tplData);
          setEmployees(empData);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getApiErrorMessage(err, "Unable to load KRA goals."));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [canAssign, canManageTeam]);

  useEffect(() => {
    if (!notice) return undefined;
    const timeout = setTimeout(() => setNotice(""), 4500);
    return () => clearTimeout(timeout);
  }, [notice]);

  const filteredAssignments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assignments.filter((item) => {
      if (statusFilter && item.status !== statusFilter) return false;
      if (templateFilter && String(item.templateId) !== templateFilter) {
        return false;
      }
      if (!q) return true;
      return [
        item.assignmentCode,
        item.employeeName,
        item.employeeCode,
        item.templateName,
        item.reviewCycle,
      ].some((v) => String(v || "").toLowerCase().includes(q));
    });
  }, [assignments, search, statusFilter, templateFilter]);

  const stats = useMemo(() => {
    const active = assignments.filter((a) => a.status !== "CANCELLED");
    const inProgress = assignments.filter(
      (a) =>
        a.status === "ASSIGNED" ||
        a.status === "ACKNOWLEDGED" ||
        a.status === "IN_PROGRESS",
    ).length;
    const completed = assignments.filter(
      (a) => a.status === "COMPLETED",
    ).length;
    const avgProgress =
      active.length > 0
        ? Math.round(
            active.reduce((sum, a) => sum + (Number(a.overallProgress) || 0), 0) /
              active.length,
          )
        : 0;
    return {
      total: assignments.length,
      inProgress,
      completed,
      avgProgress,
    };
  }, [assignments]);

  const selectedAssignment = assignments.find(
    (a) => a.id === selectedAssignmentId,
  );

  const handleCreated = (result) => {
    const createdList = Array.isArray(result?.assignments)
      ? result.assignments
      : [];
    setAssignments((prev) => [...createdList, ...prev]);
    setShowAssignModal(false);
    setNotice(
      `Assigned KRA goals to ${createdList.length} employee${createdList.length === 1 ? "" : "s"}.`,
    );
  };

  const handleAssignmentUpdated = (updated, message) => {
    setAssignments((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item)),
    );
    setNotice(message);
  };

  const handleDeleteAssignment = async () => {
    if (!deleteTarget) return;
    try {
      await deleteKraAssignment(deleteTarget.id);
      setAssignments((prev) =>
        prev.filter((item) => item.id !== deleteTarget.id),
      );
      if (selectedAssignmentId === deleteTarget.id) {
        setSelectedAssignmentId(null);
      }
      setNotice(`Assignment ${deleteTarget.assignmentCode} deleted.`);
      setError("");
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to delete assignment."));
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <main className={styles.page}>
      <PerformanceHeader
        icon={UserCheck}
        title={isHrOrAdmin ? "KRA Assignments" : "My KRA Goals"}
        description={
          isHrOrAdmin
            ? "Assign KRA templates with employee-specific targets and monitor goal progress."
            : "Acknowledge your assigned KRA goals and keep your progress updated before appraisal cycles."
        }
        actions={
          canAssign ? (
            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.primary}`}
              onClick={() => setShowAssignModal(true)}
            >
              <Plus size={16} />
              Assign KRA
            </button>
          ) : null
        }
      />

      {error ? (
        <div className={styles.errorNotice} role="alert">
          <CircleAlert size={17} />
          <span>{error}</span>
          <button
            type="button"
            className={styles.noticeClose}
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            <X size={15} />
          </button>
        </div>
      ) : null}

      {notice ? (
        <div className={styles.notice} role="status">
          <CircleCheckBig size={17} />
          <span>{notice}</span>
          <button
            type="button"
            className={styles.noticeClose}
            onClick={() => setNotice("")}
            aria-label="Dismiss notification"
          >
            <X size={15} />
          </button>
        </div>
      ) : null}

      <section className={styles.statsGrid}>
        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.blue}`}>
            <UserCheck size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Total Goal Sets</span>
            <strong>{loading ? "—" : stats.total}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.amber}`}>
            <Clock3 size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Active / In Progress</span>
            <strong>{loading ? "—" : stats.inProgress}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.green}`}>
            <CheckCircle2 size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Completed</span>
            <strong>{loading ? "—" : stats.completed}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.purple}`}>
            <TrendingUp size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Avg Goal Progress</span>
            <strong>{loading ? "—" : `${stats.avgProgress}%`}</strong>
          </div>
        </article>
      </section>

      <section className={styles.toolbar} aria-label="Assignment filters">
        <div className={styles.searchBox}>
          <Search size={16} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by employee, code, template, or period..."
            aria-label="Search assignments"
          />
        </div>

        <select
          className={styles.filterSelect}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          {ASSIGNMENT_STATUSES.map((status) => (
            <option key={status} value={status}>
              {formatAssignmentStatus(status)}
            </option>
          ))}
        </select>

        {templates.length > 0 ? (
          <select
            className={styles.filterSelect}
            value={templateFilter}
            onChange={(e) => setTemplateFilter(e.target.value)}
            aria-label="Filter by template"
          >
            <option value="">All templates</option>
            {templates.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.name}
              </option>
            ))}
          </select>
        ) : null}

        <span className={styles.resultCount}>
          Showing {filteredAssignments.length} of {assignments.length}
        </span>
      </section>

      <section className={styles.panel}>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Code</th>
                <th>Employee</th>
                <th>KRA Template</th>
                <th>Period & Due</th>
                <th>Goal Progress</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className={styles.emptyCell}>
                    Loading KRA goals...
                  </td>
                </tr>
              ) : filteredAssignments.length === 0 ? (
                <tr>
                  <td colSpan={7} className={styles.emptyCell}>
                    {isHrOrAdmin
                      ? 'No KRA assignments found yet. Click "Assign KRA" to assign goals.'
                      : "No KRA goals have been assigned to you yet."}
                  </td>
                </tr>
              ) : (
                filteredAssignments.map((item) => {
                  const rowPerms = getKraAssignmentPermissions(item, currentUser);
                  const needsAck = rowPerms.canAcknowledge;
                  const canActOnRow =
                    rowPerms.canSaveTask || rowPerms.hasAnyWorkflowAction;
                  return (
                    <tr key={item.id}>
                      <td>
                        <div className={styles.primaryText}>
                          {item.assignmentCode}
                        </div>
                      </td>
                      <td>
                        <div className={styles.primaryText}>
                          {item.employeeName}
                          {needsAck ? (
                            <span
                              style={{
                                marginLeft: "6px",
                                fontSize: "11px",
                                fontWeight: 600,
                                color: "#2f6fed",
                              }}
                            >
                              (You)
                            </span>
                          ) : null}
                        </div>
                        <div className={styles.secondaryText}>
                          {item.employeeCode} ·{" "}
                          {item.employeeDepartmentName || item.department}
                        </div>
                      </td>
                      <td>
                        <div className={styles.primaryText}>
                          {item.templateName}
                        </div>
                        <div className={styles.secondaryText}>
                          {item.totalTasks} goal
                          {item.totalTasks === 1 ? "" : "s"}
                        </div>
                      </td>
                      <td>
                        <div className={styles.primaryText}>
                          {item.reviewCycle}
                        </div>
                        <div className={styles.secondaryText}>
                          Due {formatDate(item.dueDate)}
                        </div>
                      </td>
                      <td>
                        <div className={styles.progressWrap}>
                          <div className={styles.progressMeta}>
                            <span>{item.overallProgress}%</span>
                            <span>
                              {item.completedTasks}/{item.totalTasks}
                            </span>
                          </div>
                          <div className={styles.progressTrack}>
                            <span
                              className={`${styles.progressFill} ${
                                item.overallProgress >= 100
                                  ? styles.progressComplete
                                  : ""
                              }`}
                              style={{
                                width: `${Math.min(Math.max(item.overallProgress, 0), 100)}%`,
                              }}
                            />
                          </div>
                        </div>
                      </td>
                      <td>
                        <span
                          className={`${styles.badge} ${
                            styles[`status${item.status}`] || ""
                          }`}
                        >
                          {formatAssignmentStatus(item.status)}
                        </span>
                      </td>
                      <td>
                        <div className={styles.actionsCell}>
                          <button
                            type="button"
                            className={`${buttonStyles.button} ${
                              needsAck
                                ? buttonStyles.primary
                                : buttonStyles.secondary
                            } ${styles.actionPrimaryBtn}`}
                            onClick={() => setSelectedAssignmentId(item.id)}
                          >
                            <Eye size={14} />
                            {needsAck
                              ? "Acknowledge"
                              : canActOnRow
                                ? "Update / View"
                                : "View"}
                          </button>
                          {isHrOrAdmin ? (
                            <button
                              type="button"
                              className={`${buttonStyles.button} ${buttonStyles.danger} ${buttonStyles.iconOnly}`}
                              disabled={!rowPerms.canDelete}
                              title={
                                !rowPerms.canDelete
                                  ? "Completed or locked goals cannot be deleted"
                                  : "Delete assignment"
                              }
                              aria-label={`Delete ${item.assignmentCode}`}
                              onClick={() => setDeleteTarget(item)}
                            >
                              <Trash2 size={14} />
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {canAssign && showAssignModal ? (
        <AssignKraModal
          templates={templates}
          employees={employees}
          onClose={() => setShowAssignModal(false)}
          onCreated={handleCreated}
        />
      ) : null}

      {selectedAssignment ? (
        <AssignmentDetailsModal
          key={`${selectedAssignment.id}-${selectedAssignment.updatedAt}`}
          assignment={selectedAssignment}
          templates={templates}
          currentUser={currentUser}
          onClose={() => setSelectedAssignmentId(null)}
          onUpdated={handleAssignmentUpdated}
        />
      ) : null}

      {deleteTarget ? (
        <ConfirmDialog
          title="Delete assignment"
          message={`Delete assignment ${deleteTarget.assignmentCode} for ${deleteTarget.employeeName}? This cannot be undone.`}
          confirmLabel="Delete Assignment"
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleDeleteAssignment}
        />
      ) : null}
    </main>
  );
}

export default KraAssignments;
