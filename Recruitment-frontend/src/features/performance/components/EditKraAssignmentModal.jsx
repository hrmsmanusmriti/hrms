import { useMemo, useState } from "react";
import { CircleAlert, Info, Pencil, Save } from "lucide-react";

import { formatAssignmentStatus, formatRoleLabel } from "../utils/performanceLabels";
import { getEligibleReviewersForTemplate } from "../utils/performancePermissions";
import {
  getApiErrorMessage,
  updateKraAssignment,
} from "../services/performanceApi";
import buttonStyles from "./Buttons.module.css";
import Modal from "./Modal";
import styles from "./AssignKraModal.module.css";

function toDateInputValue(value) {
  if (!value) return "";
  return String(value).slice(0, 10);
}

function EditKraAssignmentModal({
  assignment,
  templates = [],
  employees = [],
  onClose,
  onUpdated,
}) {
  const [reviewCycle, setReviewCycle] = useState(assignment.reviewCycle || "");
  const [periodStart, setPeriodStart] = useState(() =>
    toDateInputValue(assignment.periodStart),
  );
  const [periodEnd, setPeriodEnd] = useState(() =>
    toDateInputValue(assignment.periodEnd),
  );
  const [dueDate, setDueDate] = useState(() =>
    toDateInputValue(assignment.dueDate),
  );
  const [reviewerEmployeeId, setReviewerEmployeeId] = useState(
    assignment.reviewerEmployeeId ? String(assignment.reviewerEmployeeId) : "",
  );
  const [hrRemarks, setHrRemarks] = useState(assignment.hrRemarks || "");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const matchedTemplate = useMemo(
    () =>
      templates.find((tpl) => Number(tpl.id) === Number(assignment.templateId)) || {
        name: assignment.templateName,
        department: assignment.department,
      },
    [templates, assignment.templateId, assignment.templateName, assignment.department],
  );

  const reviewerOptions = useMemo(
    () =>
      getEligibleReviewersForTemplate(employees, matchedTemplate, [
        assignment.employeeId,
      ]),
    [employees, matchedTemplate, assignment.employeeId],
  );

  const effectiveReviewerId = reviewerOptions.some(
    (emp) => String(emp.id) === String(reviewerEmployeeId),
  )
    ? reviewerEmployeeId
    : "";

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");
    setSaving(true);

    try {
      const updated = await updateKraAssignment(assignment.id, {
        reviewCycle: reviewCycle.trim(),
        periodStart,
        periodEnd,
        dueDate,
        reviewerEmployeeId: effectiveReviewerId
          ? Number(effectiveReviewerId)
          : null,
        hrRemarks: hrRemarks.trim() || null,
      });
      onUpdated(updated, `Assignment ${updated.assignmentCode} updated.`);
    } catch (err) {
      setFormError(
        getApiErrorMessage(err, "Unable to update assignment details."),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={`Edit Assignment · ${assignment.assignmentCode}`}
      subtitle={`${assignment.employeeName} (${assignment.employeeCode}) · ${assignment.templateName}`}
      icon={Pencil}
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
            form="edit-kra-assignment-form"
            className={`${buttonStyles.button} ${buttonStyles.primary}`}
            disabled={saving}
          >
            <Save size={15} />
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </>
      }
    >
      <form id="edit-kra-assignment-form" onSubmit={handleSubmit}>
        <div className={styles.guideBanner}>
          <Info size={16} className={styles.guideIcon} />
          <span>
            Status: <strong>{formatAssignmentStatus(assignment.status)}</strong>.
            To customize individual KPI metrics or specific targets, use{" "}
            <strong>Update / View</strong>.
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
            <div>
              <h3 className={styles.stepTitle}>Schedule &amp; Reviewer</h3>
              <p className={styles.stepHint}>
                Update period label, date window, due date, or assigned reviewer.
              </p>
            </div>
          </div>

          <div className={styles.formGrid}>
            <div className={styles.field}>
              <label htmlFor="edit-assign-cycle">Period / Cycle Label *</label>
              <input
                id="edit-assign-cycle"
                type="text"
                value={reviewCycle}
                onChange={(e) => setReviewCycle(e.target.value)}
                maxLength={60}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="edit-assign-reviewer">Reviewer / Manager</label>
              <select
                id="edit-assign-reviewer"
                value={effectiveReviewerId}
                onChange={(e) => setReviewerEmployeeId(e.target.value)}
              >
                <option value="">Unassigned (Department Manager)</option>
                {reviewerOptions.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName} ({formatRoleLabel(emp.roleCode)})
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.field}>
              <label htmlFor="edit-assign-start">Goal Start Date *</label>
              <input
                id="edit-assign-start"
                type="date"
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="edit-assign-end">Goal End Date *</label>
              <input
                id="edit-assign-end"
                type="date"
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="edit-assign-due">
                Check-in / Submission Due Date *
              </label>
              <input
                id="edit-assign-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
              />
            </div>
          </div>
        </div>

        <div className={styles.field}>
          <label htmlFor="edit-assign-remarks">
            Instructions / Notes (optional)
          </label>
          <textarea
            id="edit-assign-remarks"
            rows={2}
            value={hrRemarks}
            onChange={(e) => setHrRemarks(e.target.value)}
            placeholder="Optional HR instructions or notes for this assignment..."
          />
        </div>
      </form>
    </Modal>
  );
}

export default EditKraAssignmentModal;
