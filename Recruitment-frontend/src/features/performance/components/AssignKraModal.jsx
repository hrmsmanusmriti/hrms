import { useMemo, useState } from "react";
import { CircleAlert, Info, Plus, UserCheck } from "lucide-react";

import { formatRoleLabel } from "../utils/performanceLabels";
import {
  getEligibleEmployeesForTemplate,
  getEligibleReviewersForTemplate,
} from "../utils/performancePermissions";
import {
  createKraAssignments,
  getApiErrorMessage,
} from "../services/performanceApi";
import buttonStyles from "./Buttons.module.css";
import Modal from "./Modal";
import styles from "./AssignKraModal.module.css";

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

  const selectedTemplate = useMemo(
    () =>
      balancedTemplates.find((tpl) => String(tpl.id) === String(templateId)) ||
      null,
    [balancedTemplates, templateId],
  );

  const eligibleEmployees = useMemo(
    () => getEligibleEmployeesForTemplate(employees, selectedTemplate),
    [employees, selectedTemplate],
  );

  const reviewerOptions = useMemo(
    () =>
      getEligibleReviewersForTemplate(
        employees,
        selectedTemplate,
        selectedEmployeeIds,
      ),
    [employees, selectedTemplate, selectedEmployeeIds],
  );

  const effectiveReviewerId = reviewerOptions.some(
    (emp) => String(emp.id) === String(reviewerEmployeeId),
  )
    ? reviewerEmployeeId
    : "";

  const roles = useMemo(
    () =>
      [...new Set(eligibleEmployees.map((e) => e.designationTitle))]
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b)),
    [eligibleEmployees],
  );

  const filteredEmployees = useMemo(() => {
    const q = employeeSearch.trim().toLowerCase();
    return eligibleEmployees.filter((emp) => {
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
  }, [eligibleEmployees, employeeSearch, roleFilter]);

  const handleTemplateChange = (nextId) => {
    setTemplateId(nextId);
    setRoleFilter("all");
    const nextTemplate =
      balancedTemplates.find((tpl) => String(tpl.id) === String(nextId)) || null;
    const nextEligibleIds = new Set(
      getEligibleEmployeesForTemplate(employees, nextTemplate).map((e) => e.id),
    );
    setSelectedEmployeeIds((prev) =>
      prev.filter((id) => nextEligibleIds.has(id)),
    );
  };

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
        reviewerEmployeeId: effectiveReviewerId
          ? Number(effectiveReviewerId)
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
          <Info size={16} className={styles.guideIcon} />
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
                  Choose Template &amp; Goal Period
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
                onChange={(e) => handleTemplateChange(e.target.value)}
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
                value={effectiveReviewerId}
                onChange={(e) => setReviewerEmployeeId(e.target.value)}
              >
                <option value="">
                  Auto-assign Reporting Manager (Recommended)
                </option>
                {reviewerOptions.map((emp) => (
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
                  {selectedTemplate
                    ? `Showing eligible team members for "${selectedTemplate.name}" (${selectedTemplate.role || selectedTemplate.department}).`
                    : "Filter by job role or name, then tick everyone who should receive this template."}
                </p>
              </div>
            </div>
          </div>

          <div className={styles.pickerToolbar}>
            <div className={`${styles.field} ${styles.pickerSearchField}`}>
              <input
                id="assign-emp-search"
                type="search"
                value={employeeSearch}
                onChange={(e) => setEmployeeSearch(e.target.value)}
                placeholder="Search by name, code, or role..."
              />
            </div>

            <div className={`${styles.field} ${styles.pickerRoleField}`}>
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
              <div className={styles.emptyText}>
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

export default AssignKraModal;
