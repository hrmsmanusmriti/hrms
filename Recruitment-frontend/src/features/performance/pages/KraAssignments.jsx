import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  CircleAlert,
  CircleCheckBig,
  Clock3,
  Eye,
  Plus,
  Save,
  Search,
  Trash2,
  TrendingUp,
  UserCheck,
  X,
} from "lucide-react";

import { formatDate, formatWeightage } from "../data/kraTemplates";
import {
  createKraAssignments,
  deleteKraAssignment,
  fetchAssignableEmployees,
  fetchKraAssignments,
  fetchKraRoles,
  fetchKraTemplates,
  getApiErrorMessage,
  updateKraAssignmentStatus,
  updateKraTaskProgress,
} from "../services/performanceApi";
import buttonStyles from "../components/Buttons.module.css";
import ConfirmDialog from "../components/ConfirmDialog";
import Modal from "../components/Modal";
import PerformanceHeader from "../components/PerformanceHeader";
import styles from "./KraAssignments.module.css";

const ASSIGNMENT_STATUSES = [
  "ASSIGNED",
  "IN_PROGRESS",
  "SUBMITTED",
  "REVIEWED",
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

function AssignKraModal({ templates, onClose, onCreated }) {
  const balancedTemplates = useMemo(
    () => templates.filter((tpl) => tpl.isBalanced),
    [templates],
  );

  const [templateId, setTemplateId] = useState(
    balancedTemplates[0]?.id ? String(balancedTemplates[0].id) : "",
  );
  const selectedTemplate = useMemo(
    () =>
      balancedTemplates.find((tpl) => String(tpl.id) === templateId) || null,
    [balancedTemplates, templateId],
  );
  const roleCode = selectedTemplate?.roleCode || "";
  const roleLabel = selectedTemplate?.roleLabel || roleCode;

  const [employees, setEmployees] = useState([]);
  const [employeesLoading, setEmployeesLoading] = useState(true);
  const [employeesError, setEmployeesError] = useState("");
  const [employeeReloadKey, setEmployeeReloadKey] = useState(0);
  const [reviewers, setReviewers] = useState([]);
  const [reviewersLoading, setReviewersLoading] = useState(true);
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState([]);
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [reviewerEmployeeId, setReviewerEmployeeId] = useState("");
  const [reviewCycle, setReviewCycle] = useState("Q4-2026");
  const [periodStart, setPeriodStart] = useState(todayIso);
  const [periodEnd, setPeriodEnd] = useState(() => plusDaysIso(90));
  const [dueDate, setDueDate] = useState(() => plusDaysIso(75));
  const [hrRemarks, setHrRemarks] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Reviewer override is independent of the template role: a manager or HR
  // admin can review any employee's assignment, so this list is not
  // role-filtered.
  useEffect(() => {
    let cancelled = false;

    fetchAssignableEmployees()
      .then((data) => {
        if (!cancelled) {
          setReviewers(Array.isArray(data) ? data : []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setReviewers([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setReviewersLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!roleCode) {
      return undefined;
    }

    let cancelled = false;

    fetchAssignableEmployees({ roleCode })
      .then((data) => {
        if (!cancelled) {
          setEmployees(
            (Array.isArray(data) ? data : []).filter(
              (emp) => emp.roleCode === roleCode,
            ),
          );
          setEmployeesError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setEmployees([]);
          setEmployeesError(
            getApiErrorMessage(
              err,
              "Unable to load employees for the selected role.",
            ),
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setEmployeesLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [roleCode, templateId, employeeReloadKey]);

  const handleTemplateChange = (nextTemplateId) => {
    const nextTemplate = balancedTemplates.find(
      (tpl) => String(tpl.id) === nextTemplateId,
    );

    setTemplateId(nextTemplateId);
    setSelectedEmployeeIds([]);
    setReviewerEmployeeId("");
    setEmployeeSearch("");
    setEmployees([]);
    setEmployeesError("");
    setEmployeesLoading(Boolean(nextTemplate?.roleCode));
  };

  const handleRetryEmployees = () => {
    setEmployeesError("");
    setEmployeesLoading(true);
    setEmployeeReloadKey((key) => key + 1);
  };

  const filteredEmployees = useMemo(() => {
    const q = employeeSearch.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter((emp) =>
      [
        emp.fullName,
        emp.employeeCode,
        emp.email,
        emp.departmentName,
        emp.roleLabel,
      ].some((v) => String(v || "").toLowerCase().includes(q)),
    );
  }, [employees, employeeSearch]);

  const toggleEmployee = (empId) => {
    setSelectedEmployeeIds((prev) =>
      prev.includes(empId)
        ? prev.filter((id) => id !== empId)
        : [...prev, empId],
    );
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");

    if (!selectedTemplate) {
      setFormError("Select a balanced KRA template.");
      return;
    }
    if (!roleCode) {
      setFormError("The selected template does not have a role configured.");
      return;
    }
    if (employeesLoading) {
      setFormError("Wait for the role's employees to finish loading.");
      return;
    }
    if (selectedEmployeeIds.length === 0) {
      setFormError(`Select at least one employee with the ${roleLabel} role.`);
      return;
    }

    const allowedIds = new Set(employees.map((emp) => emp.id));
    if (selectedEmployeeIds.some((id) => !allowedIds.has(id))) {
      setFormError(
        "Selected employees do not match the template role. Re-select employees from the listed role.",
      );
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
      title="Assign KRA Template"
      subtitle="Select a balanced KRA template, review its role, and assign it to employees in that role."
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
            disabled={saving || balancedTemplates.length === 0}
          >
            <Plus size={15} />
            {saving ? "Assigning..." : "Create Assignments"}
          </button>
        </>
      }
    >
      <form id="assign-kra-form" onSubmit={handleSubmit}>
        {formError ? (
          <div className={styles.errorNotice} role="alert">
            <CircleAlert size={16} />
            <span>{formError}</span>
          </div>
        ) : null}

        {balancedTemplates.length === 0 ? (
          <div className={styles.errorNotice} role="alert">
            <CircleAlert size={16} />
            <span>
              No balanced KRA templates are available. Create or fix a template
              so its weightages total 100% before assigning.
            </span>
          </div>
        ) : null}

        <div className={styles.formGrid}>
          <div className={styles.field}>
            <label htmlFor="assign-template">KRA Template</label>
            <select
              id="assign-template"
              value={templateId}
              onChange={(e) => handleTemplateChange(e.target.value)}
            >
              <option value="">Select template</option>
              {balancedTemplates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name} · {tpl.roleLabel || tpl.roleCode} ({tpl.kraCount}{" "}
                  KRAs)
                </option>
              ))}
            </select>
          </div>

          <div className={styles.field}>
            <label htmlFor="assign-role">Role</label>
            <input
              id="assign-role"
              type="text"
              className={styles.readOnlyInput}
              value={roleLabel || ""}
              placeholder="Select a template to load its role"
              readOnly
              aria-label="Role selected from template"
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="assign-cycle">Review Cycle</label>
            <input
              id="assign-cycle"
              type="text"
              value={reviewCycle}
              onChange={(e) => setReviewCycle(e.target.value)}
              placeholder="e.g. Q4-2026"
              maxLength={60}
              required
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="assign-start">Period Start</label>
            <input
              id="assign-start"
              type="date"
              value={periodStart}
              onChange={(e) => setPeriodStart(e.target.value)}
              required
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="assign-end">Period End</label>
            <input
              id="assign-end"
              type="date"
              value={periodEnd}
              onChange={(e) => setPeriodEnd(e.target.value)}
              required
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="assign-due">Due Date</label>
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
              Reviewer Override (optional)
            </label>
            <select
              id="assign-reviewer"
              value={reviewerEmployeeId}
              onChange={(e) => setReviewerEmployeeId(e.target.value)}
              disabled={reviewersLoading}
            >
              <option value="">Default (Reporting Manager)</option>
              {reviewers.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName} ({emp.roleLabel || emp.roleCode})
                </option>
              ))}
            </select>
          </div>

          <div className={`${styles.field} ${styles.fullWidth}`}>
            <label htmlFor="assign-emp-search">
              Employees · {roleLabel || "select a role"} (
              {selectedEmployeeIds.length} selected)
            </label>
            <input
              id="assign-emp-search"
              type="search"
              value={employeeSearch}
              onChange={(e) => setEmployeeSearch(e.target.value)}
              placeholder="Filter employees by name, code or department..."
              disabled={!roleCode || employeesLoading || Boolean(employeesError)}
            />
            <div className={styles.employeePicker}>
              {!roleCode ? (
                <div className={styles.secondaryText}>
                  Select a KRA template to load employees for its role.
                </div>
              ) : employeesLoading ? (
                <div className={styles.secondaryText}>
                  Loading employees for {roleLabel}...
                </div>
              ) : employeesError ? (
                <div className={styles.pickerError}>
                  <span>{employeesError}</span>
                  <button
                    type="button"
                    className={`${buttonStyles.button} ${buttonStyles.secondary}`}
                    onClick={handleRetryEmployees}
                  >
                    Retry
                  </button>
                </div>
              ) : filteredEmployees.length === 0 ? (
                <div className={styles.secondaryText}>
                  {employees.length === 0
                    ? `No active employees found with the ${roleLabel} role.`
                    : "No employees match your search."}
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
                      {emp.departmentName} · {emp.roleLabel || emp.roleCode}
                    </span>
                  </label>
                ))
              )}
            </div>
          </div>

          <div className={`${styles.field} ${styles.fullWidth}`}>
            <label htmlFor="assign-remarks">HR Remarks (optional)</label>
            <textarea
              id="assign-remarks"
              rows={2}
              value={hrRemarks}
              onChange={(e) => setHrRemarks(e.target.value)}
              placeholder="Any instructions or context for this KRA cycle..."
            />
          </div>
        </div>
      </form>
    </Modal>
  );
}

function AssignmentDetailsModal({
  assignment,
  onClose,
  onUpdated,
}) {
  const [taskDrafts, setTaskDrafts] = useState(() =>
    Object.fromEntries(
      (assignment.tasks || []).map((t) => [
        t.id,
        {
          progressPercent: String(t.progressPercent ?? 0),
          status: t.status || "PENDING",
          managerRating:
            t.managerRating !== null && t.managerRating !== undefined
              ? String(t.managerRating)
              : "",
          managerComments: t.managerComments || "",
        },
      ]),
    ),
  );
  const [busyTaskId, setBusyTaskId] = useState(null);
  const [busyStatus, setBusyStatus] = useState(false);
  const [modalError, setModalError] = useState("");

  const isLocked =
    assignment.status === "COMPLETED" || assignment.status === "CANCELLED";

  const updateDraft = (taskId, field, value) => {
    setTaskDrafts((prev) => ({
      ...prev,
      [taskId]: {
        ...prev[taskId],
        [field]: value,
      },
    }));
  };

  const handleSaveTask = async (taskId) => {
    const draft = taskDrafts[taskId];
    if (!draft) return;

    setBusyTaskId(taskId);
    setModalError("");
    try {
      const payload = {
        progressPercent: Number(draft.progressPercent),
        status: draft.status,
        managerComments: draft.managerComments,
      };
      if (draft.managerRating !== "") {
        payload.managerRating = Number(draft.managerRating);
      }
      const updated = await updateKraTaskProgress(
        assignment.id,
        taskId,
        payload,
      );
      onUpdated(updated, "Task progress updated.");
    } catch (err) {
      setModalError(getApiErrorMessage(err, "Unable to update task."));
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
      onUpdated(updated, `Assignment marked as ${nextStatus}.`);
    } catch (err) {
      setModalError(
        getApiErrorMessage(err, "Unable to update assignment status."),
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
          <span>Overall Progress</span>
          <strong>
            {assignment.overallProgress}% ({assignment.completedTasks}/
            {assignment.totalTasks} tasks)
          </strong>
        </div>

        <div className={styles.detailCard}>
          <span>Weighted Score</span>
          <strong>
            {assignment.weightedScore !== null
              ? `${assignment.weightedScore} / 100`
              : "Not rated yet"}
          </strong>
        </div>

        <div className={styles.detailCard}>
          <span>Status & Due Date</span>
          <strong>
            {assignment.status} · {formatDate(assignment.dueDate)}
          </strong>
        </div>
      </div>

      <div className={styles.taskList}>
        {(assignment.tasks || []).map((task) => {
          const draft = taskDrafts[task.id] || {};
          return (
            <div key={task.id} className={styles.taskItem}>
              <div className={styles.taskHeader}>
                <div>
                  <h4 className={styles.taskTitle}>{task.title}</h4>
                  {task.description ? (
                    <p className={styles.taskDesc}>{task.description}</p>
                  ) : null}
                </div>
                <span className={styles.weightPill}>
                  {formatWeightage(task.weightage)}
                </span>
              </div>

              <div className={styles.taskControls}>
                <div className={styles.field}>
                  <label>Task Status</label>
                  <select
                    value={draft.status || "PENDING"}
                    disabled={isLocked}
                    onChange={(e) =>
                      updateDraft(task.id, "status", e.target.value)
                    }
                  >
                    <option value="PENDING">PENDING</option>
                    <option value="IN_PROGRESS">IN_PROGRESS</option>
                    <option value="COMPLETED">COMPLETED</option>
                  </select>
                </div>

                <div className={styles.field}>
                  <label>Progress %</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    disabled={isLocked}
                    value={draft.progressPercent ?? "0"}
                    onChange={(e) =>
                      updateDraft(task.id, "progressPercent", e.target.value)
                    }
                  />
                </div>

                <div className={styles.field}>
                  <label>Mgr Rating (0-10)</label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    step="0.5"
                    disabled={isLocked}
                    value={draft.managerRating ?? ""}
                    onChange={(e) =>
                      updateDraft(task.id, "managerRating", e.target.value)
                    }
                  />
                </div>

                <div className={styles.field}>
                  <label>Manager Remarks</label>
                  <input
                    type="text"
                    disabled={isLocked}
                    value={draft.managerComments ?? ""}
                    onChange={(e) =>
                      updateDraft(task.id, "managerComments", e.target.value)
                    }
                    placeholder="Review feedback..."
                  />
                </div>

                <button
                  type="button"
                  className={`${buttonStyles.button} ${buttonStyles.primary}`}
                  disabled={isLocked || busyTaskId === task.id}
                  onClick={() => handleSaveTask(task.id)}
                >
                  <Save size={14} />
                  {busyTaskId === task.id ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {!isLocked ? (
        <div className={styles.statusBar}>
          <span className={styles.secondaryText}>
            Update assignment lifecycle status:
          </span>
          <div className={styles.statusActions}>
            {assignment.status === "SUBMITTED" ? (
              <button
                type="button"
                className={`${buttonStyles.button} ${buttonStyles.secondary}`}
                disabled={busyStatus}
                onClick={() => handleStatusChange("REVIEWED")}
              >
                Mark Reviewed
              </button>
            ) : null}

            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.primary}`}
              disabled={busyStatus}
              onClick={() => handleStatusChange("COMPLETED")}
            >
              <CheckCircle2 size={15} />
              Mark Completed
            </button>

            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.danger}`}
              disabled={busyStatus}
              onClick={() => handleStatusChange("CANCELLED")}
            >
              Cancel Assignment
            </button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

function KraAssignments() {
  const [assignments, setAssignments] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [templateFilter, setTemplateFilter] = useState("");
  const [roleFilter, setRoleFilter] = useState("");

  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      fetchKraAssignments(),
      fetchKraTemplates(),
      fetchKraRoles(),
    ])
      .then(([assignData, tplData, roleData]) => {
        if (!cancelled) {
          setAssignments(assignData);
          setTemplates(tplData);
          setRoles(roleData);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getApiErrorMessage(err, "Unable to load KRA assignments."));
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
  }, []);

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
      if (roleFilter && item.roleCode !== roleFilter) return false;
      if (!q) return true;
      return [
        item.assignmentCode,
        item.employeeName,
        item.employeeCode,
        item.templateName,
        item.roleCode,
        item.roleLabel,
        item.reviewCycle,
      ].some((v) => String(v || "").toLowerCase().includes(q));
    });
  }, [assignments, search, statusFilter, templateFilter, roleFilter]);

  const stats = useMemo(() => {
    const active = assignments.filter((a) => a.status !== "CANCELLED");
    const inProgress = assignments.filter(
      (a) => a.status === "ASSIGNED" || a.status === "IN_PROGRESS",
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
      `Created ${createdList.length} KRA assignment${createdList.length === 1 ? "" : "s"}.`,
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
        title="KRA Assignments"
        description="Assign KRA templates to employees and managers and monitor task progress."
        actions={
          <button
            type="button"
            className={`${buttonStyles.button} ${buttonStyles.primary}`}
            onClick={() => setShowAssignModal(true)}
          >
            <Plus size={16} />
            Assign KRA
          </button>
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
            <span className={styles.statLabel}>Total assignments</span>
            <strong>{loading ? "—" : stats.total}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.amber}`}>
            <Clock3 size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Active / In progress</span>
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
            <span className={styles.statLabel}>Avg completion</span>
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
            placeholder="Search by employee, code, template or cycle..."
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
              {status}
            </option>
          ))}
        </select>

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

        <select
          className={styles.filterSelect}
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          aria-label="Filter by role"
        >
          <option value="">All roles</option>
          {roles.map((role) => (
            <option key={role.roleCode} value={role.roleCode}>
              {role.roleLabel}
            </option>
          ))}
        </select>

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
                <th>Role</th>
                <th>KRA Template</th>
                <th>Cycle & Due</th>
                <th>Progress</th>
                <th>Score</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className={styles.emptyCell}>
                    Loading KRA assignments...
                  </td>
                </tr>
              ) : filteredAssignments.length === 0 ? (
                <tr>
                  <td colSpan={9} className={styles.emptyCell}>
                    No KRA assignments found. Click "Assign KRA" to assign a
                    template.
                  </td>
                </tr>
              ) : (
                filteredAssignments.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className={styles.primaryText}>
                        {item.assignmentCode}
                      </div>
                    </td>
                    <td>
                      <div className={styles.primaryText}>
                        {item.employeeName}
                      </div>
                      <div className={styles.secondaryText}>
                        {item.employeeCode}
                        {item.employeeDepartmentName
                          ? ` · ${item.employeeDepartmentName}`
                          : ""}
                      </div>
                    </td>
                    <td>
                      <div className={styles.primaryText}>
                        {item.roleLabel || item.roleCode || "—"}
                      </div>
                      {item.roleCode && item.roleLabel !== item.roleCode ? (
                        <div className={styles.secondaryText}>
                          {item.roleCode}
                        </div>
                      ) : null}
                    </td>
                    <td>
                      <div className={styles.primaryText}>
                        {item.templateName}
                      </div>
                      <div className={styles.secondaryText}>
                        {item.totalTasks} KRAs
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
                      {item.weightedScore !== null
                        ? `${item.weightedScore}%`
                        : "—"}
                    </td>
                    <td>
                      <span
                        className={`${styles.badge} ${
                          styles[`status${item.status}`] || ""
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td>
                      <div className={styles.actionsCell}>
                        <button
                          type="button"
                          className={`${buttonStyles.button} ${buttonStyles.secondary}`}
                          onClick={() => setSelectedAssignmentId(item.id)}
                        >
                          <Eye size={14} />
                          Tasks
                        </button>
                        <button
                          type="button"
                          className={`${buttonStyles.button} ${buttonStyles.danger} ${buttonStyles.iconOnly}`}
                          disabled={item.status === "COMPLETED"}
                          title={
                            item.status === "COMPLETED"
                              ? "Completed assignments cannot be deleted"
                              : "Delete assignment"
                          }
                          aria-label={`Delete ${item.assignmentCode}`}
                          onClick={() => setDeleteTarget(item)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showAssignModal ? (
        <AssignKraModal
          templates={templates}
          onClose={() => setShowAssignModal(false)}
          onCreated={handleCreated}
        />
      ) : null}

      {selectedAssignment ? (
        <AssignmentDetailsModal
          key={`${selectedAssignment.id}-${selectedAssignment.updatedAt}`}
          assignment={selectedAssignment}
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
