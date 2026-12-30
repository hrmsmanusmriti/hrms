import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import {
  CalendarClock,
  CheckCircle2,
  CircleAlert,
  CircleCheckBig,
  Clock3,
  Eye,
  Info,
  Lock,
  Pencil,
  Play,
  Plus,
  Save,
  Search,
  X,
} from "lucide-react";

import { formatDate } from "../data/kraTemplates";
import {
  FALLBACK_LABELS,
  formatAppraisalStatus,
  formatCycleStatus,
  formatRoleLabel,
} from "../utils/performanceLabels";
import {
  closeAppraisalCycle,
  createAppraisalCycle,
  fetchAppraisalCycleById,
  fetchAppraisalCycles,
  fetchAppraisalTemplates,
  fetchAssignableEmployees,
  getApiErrorMessage,
  launchAppraisalCycle,
  updateAppraisalCycle,
} from "../services/performanceApi";
import buttonStyles from "../components/Buttons.module.css";
import Modal from "../components/Modal";
import PerformanceHeader from "../components/PerformanceHeader";
import { canManageAppraisalCycles } from "../utils/performancePermissions";
import styles from "./AppraisalPages.module.css";

const CYCLE_STATUSES = ["DRAFT", "ACTIVE", "CLOSED"];

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function plusDaysIso(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function toDateInputValue(value) {
  if (!value) return "";
  return String(value).slice(0, 10);
}

function CycleDetailsModal({ cycle, canManage, onClose, onEdit }) {
  const [details, setDetails] = useState(cycle);
  const [loadingDetails, setLoadingDetails] = useState(true);
  const [detailError, setDetailError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetchAppraisalCycleById(cycle.id)
      .then((data) => {
        if (!cancelled && data) {
          setDetails(data);
          setDetailError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setDetailError(
            getApiErrorMessage(err, "Unable to load cycle participants."),
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDetails(false);
      });
    return () => {
      cancelled = true;
    };
  }, [cycle.id]);

  const participants = Array.isArray(details?.appraisals)
    ? details.appraisals
    : [];
  const canEditCycle =
    canManage && details.status !== "CLOSED" && details.status !== "CANCELLED";

  return (
    <Modal
      title={details.cycleName}
      subtitle={`${details.cycleCode} · ${details.appraisalTemplateName}`}
      icon={CalendarClock}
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
          {canEditCycle ? (
            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.primary}`}
              onClick={() => onEdit(details)}
            >
              <Pencil size={15} />
              Edit Cycle
            </button>
          ) : null}
        </>
      }
    >
      <div className={styles.summaryGrid}>
        <div className={styles.summaryCard}>
          <span>Status</span>
          <strong>{formatCycleStatus(details.status)}</strong>
        </div>
        <div className={styles.summaryCard}>
          <span>Weight Split</span>
          <strong>
            {details.kraWeightage}% KRA · {details.competencyWeightage}% Comp
          </strong>
        </div>
        <div className={styles.summaryCard}>
          <span>KRA Period Window</span>
          <strong>
            {formatDate(details.kraPeriodStart)} –{" "}
            {formatDate(details.kraPeriodEnd)}
          </strong>
        </div>
        <div className={styles.summaryCard}>
          <span>Completion</span>
          <strong>
            {details.completedCount} / {details.appraisalCount} completed
          </strong>
        </div>
      </div>

      <div className={styles.stepSection}>
        <div className={styles.stepHeader}>
          <div>
            <h3 className={styles.stepTitle}>Schedule & Rules</h3>
            <p className={styles.stepHint}>
              Deadlines and missing KRA assignment policy for this cycle.
            </p>
          </div>
        </div>
        <div className={styles.formGrid}>
          <div className={styles.boxSubtle}>
            <strong>Employee Self-Review Due:</strong>{" "}
            {formatDate(details.selfReviewDeadline)}
          </div>
          <div className={styles.boxSubtle}>
            <strong>Manager Review Due:</strong>{" "}
            {formatDate(details.managerReviewDeadline)}
          </div>
          <div className={styles.boxSubtle}>
            <strong>HR Calibration Due:</strong>{" "}
            {formatDate(details.hrCalibrationDeadline)}
          </div>
          <div className={styles.boxSubtle}>
            <strong>Missing KRA Policy:</strong>{" "}
            {FALLBACK_LABELS[details.missingKraFallback] ||
              details.missingKraFallback}
          </div>
        </div>
      </div>

      <div className={styles.stepSection}>
        <div className={styles.stepHeader}>
          <div>
            <h3 className={styles.stepTitle}>Stage Progress & Participants</h3>
            <p className={styles.stepHint}>
              Pending Self: {details.pendingSelfCount} · Manager Review:{" "}
              {details.selfSubmittedCount} · HR Approval:{" "}
              {details.managerReviewedCount} · Acknowledgment:{" "}
              {details.hrApprovedCount} · Completed: {details.completedCount}
            </p>
          </div>
        </div>

        {detailError ? (
          <div className={styles.errorNotice} role="alert">
            <CircleAlert size={16} />
            <span>{detailError}</span>
          </div>
        ) : null}

        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Appraisal</th>
                <th>Employee</th>
                <th>Reviewer</th>
                <th>KRA Goals</th>
                <th>Status</th>
                <th>Final Score</th>
              </tr>
            </thead>
            <tbody>
              {loadingDetails ? (
                <tr>
                  <td colSpan={6} className={styles.emptyCell}>
                    Loading participants...
                  </td>
                </tr>
              ) : participants.length === 0 ? (
                <tr>
                  <td colSpan={6} className={styles.emptyCell}>
                    {details.status === "DRAFT"
                      ? "Draft cycle has not been launched yet."
                      : "No employee appraisals generated for this cycle."}
                  </td>
                </tr>
              ) : (
                participants.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className={styles.primaryText}>
                        {item.appraisalCode}
                      </div>
                    </td>
                    <td>
                      <div className={styles.primaryText}>
                        {item.employeeName}
                      </div>
                      <div className={styles.secondaryText}>
                        {item.employeeCode}
                        {item.departmentName ? ` · ${item.departmentName}` : ""}
                      </div>
                    </td>
                    <td>{item.reviewerName || "HR / Unassigned"}</td>
                    <td>
                      <span
                        className={`${styles.pill} ${
                          item.hasKraAssignment ? styles.pillGreen : ""
                        }`}
                      >
                        {item.hasKraAssignment ? "Linked" : "Competency Only"}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`${styles.pill} ${
                          item.status === "COMPLETED"
                            ? styles.pillGreen
                            : styles.pillAmber
                        }`}
                      >
                        {formatAppraisalStatus(item.status)}
                      </span>
                    </td>
                    <td>
                      {item.finalScore !== null && item.finalScore !== undefined
                        ? `${item.finalScore} / ${details.ratingScaleMax}`
                        : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Modal>
  );
}

function EditCycleModal({ cycle, appraisalTemplates, onClose, onSaved }) {
  const isDraft = cycle.status === "DRAFT";
  const [cycleName, setCycleName] = useState(cycle.cycleName || "");
  const [appraisalTemplateId, setAppraisalTemplateId] = useState(
    cycle.appraisalTemplateId ? String(cycle.appraisalTemplateId) : "",
  );
  const [kraPeriodStart, setKraPeriodStart] = useState(() =>
    toDateInputValue(cycle.kraPeriodStart),
  );
  const [kraPeriodEnd, setKraPeriodEnd] = useState(() =>
    toDateInputValue(cycle.kraPeriodEnd),
  );
  const [selfReviewDeadline, setSelfReviewDeadline] = useState(() =>
    toDateInputValue(cycle.selfReviewDeadline),
  );
  const [managerReviewDeadline, setManagerReviewDeadline] = useState(() =>
    toDateInputValue(cycle.managerReviewDeadline),
  );
  const [hrCalibrationDeadline, setHrCalibrationDeadline] = useState(() =>
    toDateInputValue(cycle.hrCalibrationDeadline),
  );
  const [missingKraFallback, setMissingKraFallback] = useState(
    cycle.missingKraFallback || "COMPETENCY_ONLY",
  );
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    setSaving(true);
    try {
      const payload = isDraft
        ? {
            cycleName: cycleName.trim(),
            appraisalTemplateId: Number(appraisalTemplateId),
            kraPeriodStart,
            kraPeriodEnd,
            selfReviewDeadline,
            managerReviewDeadline,
            hrCalibrationDeadline,
            missingKraFallback,
          }
        : {
            cycleName: cycleName.trim(),
            selfReviewDeadline,
            managerReviewDeadline,
            hrCalibrationDeadline,
          };
      const updated = await updateAppraisalCycle(cycle.id, payload);
      onSaved(updated);
    } catch (err) {
      setFormError(getApiErrorMessage(err, "Unable to update appraisal cycle."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={`Edit Cycle · ${cycle.cycleCode}`}
      subtitle={
        isDraft
          ? "Draft cycle: all cycle settings and deadlines can be updated before launch."
          : "Active cycle: update cycle name or review deadlines."
      }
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
            form="edit-cycle-form"
            className={`${buttonStyles.button} ${buttonStyles.primary}`}
            disabled={saving}
          >
            <Save size={15} />
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </>
      }
    >
      <form id="edit-cycle-form" onSubmit={handleSubmit}>
        {!isDraft ? (
          <div className={styles.guideBanner}>
            <Info size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
            <span>
              Appraisal Template, KRA Period Window, and Missing KRA Policy are
              locked because employee appraisal forms are already generated.
            </span>
          </div>
        ) : null}

        {formError ? (
          <div className={styles.errorNotice} role="alert">
            <CircleAlert size={16} />
            <span>{formError}</span>
          </div>
        ) : null}

        <div className={styles.stepSection}>
          <div className={styles.formGrid}>
            <div className={styles.field}>
              <label htmlFor="edit-cyc-name">Cycle Name *</label>
              <input
                id="edit-cyc-name"
                type="text"
                value={cycleName}
                onChange={(e) => setCycleName(e.target.value)}
                maxLength={100}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="edit-cyc-tpl">Appraisal Template *</label>
              <select
                id="edit-cyc-tpl"
                value={appraisalTemplateId}
                onChange={(e) => setAppraisalTemplateId(e.target.value)}
                disabled={!isDraft}
              >
                {appraisalTemplates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name} ({tpl.kraWeightage}% KRA / {tpl.competencyWeightage}
                    % Comp)
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.field}>
              <label htmlFor="edit-cyc-k-start">KRA Period Start *</label>
              <input
                id="edit-cyc-k-start"
                type="date"
                value={kraPeriodStart}
                onChange={(e) => setKraPeriodStart(e.target.value)}
                disabled={!isDraft}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="edit-cyc-k-end">KRA Period End *</label>
              <input
                id="edit-cyc-k-end"
                type="date"
                value={kraPeriodEnd}
                onChange={(e) => setKraPeriodEnd(e.target.value)}
                disabled={!isDraft}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="edit-cyc-self-dl">Employee Self-Review Due *</label>
              <input
                id="edit-cyc-self-dl"
                type="date"
                value={selfReviewDeadline}
                onChange={(e) => setSelfReviewDeadline(e.target.value)}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="edit-cyc-mgr-dl">Manager Review Due *</label>
              <input
                id="edit-cyc-mgr-dl"
                type="date"
                value={managerReviewDeadline}
                onChange={(e) => setManagerReviewDeadline(e.target.value)}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="edit-cyc-hr-dl">HR Calibration Due *</label>
              <input
                id="edit-cyc-hr-dl"
                type="date"
                value={hrCalibrationDeadline}
                onChange={(e) => setHrCalibrationDeadline(e.target.value)}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="edit-cyc-fallback">If Employee Has No KRAs</label>
              <select
                id="edit-cyc-fallback"
                value={missingKraFallback}
                onChange={(e) => setMissingKraFallback(e.target.value)}
                disabled={!isDraft}
              >
                <option value="COMPETENCY_ONLY">
                  {FALLBACK_LABELS.COMPETENCY_ONLY}
                </option>
                <option value="BLOCK_IF_MISSING">
                  {FALLBACK_LABELS.BLOCK_IF_MISSING}
                </option>
              </select>
            </div>
          </div>
        </div>
      </form>
    </Modal>
  );
}

function CreateCycleModal({ appraisalTemplates, employees, onClose, onSaved }) {
  const [cycleName, setCycleName] = useState("");
  const [appraisalTemplateId, setAppraisalTemplateId] = useState(
    appraisalTemplates[0]?.id ? String(appraisalTemplates[0].id) : "",
  );
  const [kraPeriodStart, setKraPeriodStart] = useState(() => plusDaysIso(-90));
  const [kraPeriodEnd, setKraPeriodEnd] = useState(todayIso);
  const [selfReviewDeadline, setSelfReviewDeadline] = useState(() =>
    plusDaysIso(10),
  );
  const [managerReviewDeadline, setManagerReviewDeadline] = useState(() =>
    plusDaysIso(20),
  );
  const [hrCalibrationDeadline, setHrCalibrationDeadline] = useState(() =>
    plusDaysIso(30),
  );
  const [missingKraFallback, setMissingKraFallback] =
    useState("COMPETENCY_ONLY");
  const [launchNow, setLaunchNow] = useState(true);
  const [audienceMode, setAudienceMode] = useState("ALL");
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState([]);
  const [empSearch, setEmpSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("all");
  const [designationFilter, setDesignationFilter] = useState("all");
  const [empStatusFilter, setEmpStatusFilter] = useState("all");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const departments = useMemo(
    () =>
      [...new Set(employees.map((e) => e.departmentName))]
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b)),
    [employees],
  );

  const designations = useMemo(
    () =>
      [...new Set(employees.map((e) => e.designationTitle))]
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b)),
    [employees],
  );

  const filteredEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    return employees.filter((e) => {
      if (deptFilter !== "all" && e.departmentName !== deptFilter) return false;
      if (
        designationFilter !== "all" &&
        e.designationTitle !== designationFilter
      ) {
        return false;
      }
      if (empStatusFilter !== "all" && e.status !== empStatusFilter) {
        return false;
      }
      if (!q) return true;
      return [
        e.fullName,
        e.employeeCode,
        e.email,
        e.designationTitle,
        e.departmentName,
        formatRoleLabel(e.roleCode),
      ].some((v) => String(v || "").toLowerCase().includes(q));
    });
  }, [employees, empSearch, deptFilter, designationFilter, empStatusFilter]);

  const toggleEmp = (id) => {
    setSelectedEmployeeIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const selectAllVisible = () => {
    const ids = filteredEmployees.map((e) => e.id);
    setSelectedEmployeeIds((prev) => [...new Set([...prev, ...ids])]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!appraisalTemplateId) {
      setFormError("Step 1: Select an appraisal template.");
      return;
    }
    if (
      launchNow &&
      audienceMode === "SPECIFIC" &&
      selectedEmployeeIds.length === 0
    ) {
      setFormError(
        'Step 3: Select at least one employee, or choose "All Active Employees".',
      );
      return;
    }

    setSaving(true);
    try {
      const result = await createAppraisalCycle({
        cycleName: cycleName.trim(),
        appraisalTemplateId: Number(appraisalTemplateId),
        kraPeriodStart,
        kraPeriodEnd,
        selfReviewDeadline,
        managerReviewDeadline,
        hrCalibrationDeadline,
        missingKraFallback,
        launchNow,
        employeeIds:
          launchNow && audienceMode === "SPECIFIC"
            ? selectedEmployeeIds
            : undefined,
      });
      onSaved(result, launchNow);
    } catch (err) {
      setFormError(getApiErrorMessage(err, "Unable to create appraisal cycle."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Create & Launch Appraisal Cycle"
      subtitle="Follow these 3 steps to pull employees' KRA goals into a structured appraisal cycle."
      icon={CalendarClock}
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
            form="create-cycle-form"
            className={`${buttonStyles.button} ${buttonStyles.primary}`}
            disabled={saving}
          >
            <Play size={15} />
            {saving
              ? "Processing..."
              : launchNow
                ? "Create & Launch Cycle"
                : "Save as Draft"}
          </button>
        </>
      }
    >
      <form id="create-cycle-form" onSubmit={handleSubmit}>
        <div className={styles.guideBanner}>
          <Info size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
          <span>
            When launched, the system finds each employee&apos;s active{" "}
            <strong>KRA Assignment</strong> matching the KRA Period Window and
            creates their ready-to-fill Appraisal Form.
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
                  Cycle Name, Appraisal Form & KRA Window
                </h3>
                <p className={styles.stepHint}>
                  Which Appraisal Template should be used and which KRA period
                  does it evaluate?
                </p>
              </div>
            </div>
          </div>

          <div className={styles.formGrid}>
            <div className={styles.field}>
              <label htmlFor="cyc-name">Cycle Name *</label>
              <input
                id="cyc-name"
                type="text"
                value={cycleName}
                onChange={(e) => setCycleName(e.target.value)}
                placeholder="e.g. H2 2026 Performance Review"
                maxLength={100}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="cyc-tpl">Appraisal Template *</label>
              <select
                id="cyc-tpl"
                value={appraisalTemplateId}
                onChange={(e) => setAppraisalTemplateId(e.target.value)}
              >
                {appraisalTemplates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name} ({tpl.kraWeightage}% KRA / {tpl.competencyWeightage}
                    % Comp)
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.field}>
              <label htmlFor="cyc-k-start">KRA Period Start *</label>
              <input
                id="cyc-k-start"
                type="date"
                value={kraPeriodStart}
                onChange={(e) => setKraPeriodStart(e.target.value)}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="cyc-k-end">KRA Period End *</label>
              <input
                id="cyc-k-end"
                type="date"
                value={kraPeriodEnd}
                onChange={(e) => setKraPeriodEnd(e.target.value)}
                required
              />
            </div>
          </div>
        </div>

        <div className={styles.stepSection}>
          <div className={styles.stepHeader}>
            <div className={styles.stepTitleRow}>
              <span className={styles.stepNumber}>2</span>
              <div>
                <h3 className={styles.stepTitle}>
                  Review Deadlines & Fallback Rule
                </h3>
                <p className={styles.stepHint}>
                  Set due dates for each review stage and what happens if an
                  employee has no KRA goals assigned.
                </p>
              </div>
            </div>
          </div>

          <div className={styles.formGrid}>
            <div className={styles.field}>
              <label htmlFor="cyc-self-dl">Employee Self-Review Due *</label>
              <input
                id="cyc-self-dl"
                type="date"
                value={selfReviewDeadline}
                onChange={(e) => setSelfReviewDeadline(e.target.value)}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="cyc-mgr-dl">Manager Review Due *</label>
              <input
                id="cyc-mgr-dl"
                type="date"
                value={managerReviewDeadline}
                onChange={(e) => setManagerReviewDeadline(e.target.value)}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="cyc-hr-dl">HR Calibration Due *</label>
              <input
                id="cyc-hr-dl"
                type="date"
                value={hrCalibrationDeadline}
                onChange={(e) => setHrCalibrationDeadline(e.target.value)}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="cyc-fallback">If Employee Has No KRAs</label>
              <select
                id="cyc-fallback"
                value={missingKraFallback}
                onChange={(e) => setMissingKraFallback(e.target.value)}
              >
                <option value="COMPETENCY_ONLY">
                  {FALLBACK_LABELS.COMPETENCY_ONLY}
                </option>
                <option value="BLOCK_IF_MISSING">
                  {FALLBACK_LABELS.BLOCK_IF_MISSING}
                </option>
              </select>
            </div>
          </div>
        </div>

        <div className={styles.stepSection}>
          <div className={styles.stepHeader}>
            <div className={styles.stepTitleRow}>
              <span className={styles.stepNumber}>3</span>
              <div>
                <h3 className={styles.stepTitle}>
                  Launch Options & Participants
                </h3>
                <p className={styles.stepHint}>
                  Choose whether to launch right away and which employees to
                  include.
                </p>
              </div>
            </div>
          </div>

          <label className={styles.checkboxLabel}>
            <input
              type="checkbox"
              checked={launchNow}
              onChange={(e) => setLaunchNow(e.target.checked)}
            />
            Launch cycle immediately and generate appraisal forms
          </label>

          {launchNow ? (
            <>
              <div className={styles.toggleGroup}>
                <button
                  type="button"
                  className={`${styles.toggleOption} ${
                    audienceMode === "ALL" ? styles.toggleOptionActive : ""
                  }`}
                  onClick={() => setAudienceMode("ALL")}
                >
                  All Active Employees ({employees.length})
                </button>
                <button
                  type="button"
                  className={`${styles.toggleOption} ${
                    audienceMode === "SPECIFIC" ? styles.toggleOptionActive : ""
                  }`}
                  onClick={() => setAudienceMode("SPECIFIC")}
                >
                  Specific Employees ({selectedEmployeeIds.length} selected)
                </button>
              </div>

              {audienceMode === "SPECIFIC" ? (
                <>
                  <div className={styles.pickerToolbar}>
                    <div
                      className={styles.field}
                      style={{ flex: "1 1 180px" }}
                    >
                      <input
                        id="cyc-emp-search"
                        type="search"
                        value={empSearch}
                        onChange={(e) => setEmpSearch(e.target.value)}
                        placeholder="Search name or code..."
                      />
                    </div>
                    <div className={styles.field} style={{ minWidth: "150px" }}>
                      <select
                        value={deptFilter}
                        onChange={(e) => setDeptFilter(e.target.value)}
                        aria-label="Filter by department"
                      >
                        <option value="all">All departments</option>
                        {departments.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className={styles.field} style={{ minWidth: "160px" }}>
                      <select
                        value={designationFilter}
                        onChange={(e) => setDesignationFilter(e.target.value)}
                        aria-label="Filter by role or designation"
                      >
                        <option value="all">All job roles</option>
                        {designations.map((des) => (
                          <option key={des} value={des}>
                            {des}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className={styles.field} style={{ minWidth: "140px" }}>
                      <select
                        value={empStatusFilter}
                        onChange={(e) => setEmpStatusFilter(e.target.value)}
                        aria-label="Filter by employee status"
                      >
                        <option value="all">All statuses</option>
                        <option value="ACTIVE_EMPLOYEE">Confirmed</option>
                        <option value="PROBATION">Probation</option>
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
                        onClick={() => setSelectedEmployeeIds([])}
                        disabled={selectedEmployeeIds.length === 0}
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className={styles.employeePicker}>
                    {filteredEmployees.map((emp) => (
                      <label key={emp.id} className={styles.employeeOption}>
                        <input
                          type="checkbox"
                          checked={selectedEmployeeIds.includes(emp.id)}
                          onChange={() => toggleEmp(emp.id)}
                        />
                        <span className={styles.employeeOptionName}>
                          {emp.fullName} ({emp.employeeCode})
                        </span>
                        <span className={styles.employeeOptionMeta}>
                          {emp.designationTitle
                            ? `${emp.designationTitle} · `
                            : ""}
                          {emp.departmentName} · {formatRoleLabel(emp.roleCode)}
                        </span>
                      </label>
                    ))}
                  </div>
                </>
              ) : null}
            </>
          ) : null}
        </div>
      </form>
    </Modal>
  );
}

function AppraisalCycles() {
  const currentUser = useSelector((state) => state.auth.user);
  const canManage = canManageAppraisalCycles(currentUser);
  const [cycles, setCycles] = useState([]);
  const [appraisalTemplates, setAppraisalTemplates] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [viewCycle, setViewCycle] = useState(null);
  const [editCycle, setEditCycle] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [templateFilter, setTemplateFilter] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchAppraisalCycles(),
      fetchAppraisalTemplates(),
      fetchAssignableEmployees(),
    ])
      .then(([cycData, tplData, empData]) => {
        if (!cancelled) {
          setCycles(cycData);
          setAppraisalTemplates(tplData);
          setEmployees(empData);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getApiErrorMessage(err, "Unable to load appraisal cycles."));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const filteredCycles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cycles.filter((c) => {
      if (statusFilter && c.status !== statusFilter) return false;
      if (
        templateFilter &&
        String(c.appraisalTemplateId) !== templateFilter
      ) {
        return false;
      }
      if (!q) return true;
      return [c.cycleName, c.cycleCode, c.appraisalTemplateName].some((v) =>
        String(v || "").toLowerCase().includes(q),
      );
    });
  }, [cycles, search, statusFilter, templateFilter]);

  const hasFilters = Boolean(search.trim() || statusFilter || templateFilter);

  const stats = useMemo(() => {
    const active = cycles.filter((c) => c.status === "ACTIVE").length;
    const draft = cycles.filter((c) => c.status === "DRAFT").length;
    const totalAppraisals = cycles.reduce(
      (sum, c) => sum + (Number(c.appraisalCount) || 0),
      0,
    );
    const completedAppraisals = cycles.reduce(
      (sum, c) => sum + (Number(c.completedCount) || 0),
      0,
    );
    return {
      total: cycles.length,
      active,
      draft,
      totalAppraisals,
      completedAppraisals,
    };
  }, [cycles]);

  const handleCreated = (result, launched) => {
    const cycle = launched ? result?.cycle : result;
    if (cycle) {
      setCycles((prev) => [cycle, ...prev]);
    }
    setShowCreate(false);
    if (launched) {
      const fallbackCount = result?.competencyFallbackEmployees?.length || 0;
      setNotice(
        `Cycle launched with ${result?.createdAppraisals ?? 0} employee appraisal forms` +
          (fallbackCount > 0
            ? ` (${fallbackCount} scored on 100% competencies because no KRA assignment matched).`
            : "."),
      );
    } else {
      setNotice(`Draft cycle "${cycle?.cycleName}" created.`);
    }
  };

  const handleLaunchDraft = async (cycle) => {
    setBusyId(cycle.id);
    setError("");
    try {
      const result = await launchAppraisalCycle(cycle.id, { applyToAll: true });
      if (result?.cycle) {
        setCycles((prev) =>
          prev.map((c) => (c.id === cycle.id ? result.cycle : c)),
        );
      }
      setNotice(
        `Launched ${cycle.cycleCode}: generated ${result?.createdAppraisals ?? 0} appraisal forms.`,
      );
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to launch appraisal cycle."));
    } finally {
      setBusyId(null);
    }
  };

  const handleCloseCycle = async (cycle) => {
    setBusyId(cycle.id);
    setError("");
    try {
      const updated = await closeAppraisalCycle(cycle.id);
      setCycles((prev) =>
        prev.map((c) => (c.id === cycle.id ? updated : c)),
      );
      setNotice(`Cycle ${cycle.cycleCode} closed.`);
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to close appraisal cycle."));
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdatedCycle = (updated) => {
    setCycles((prev) =>
      prev.map((c) => (c.id === updated.id ? updated : c)),
    );
    setEditCycle(null);
    setError("");
    setNotice(`Cycle "${updated.cycleName}" updated.`);
  };

  return (
    <main className={styles.page}>
      <PerformanceHeader
        icon={CalendarClock}
        title="Appraisal Cycles"
        description="Launch review events that pull each employee's active KRA goals into the selected Appraisal Template."
        actions={
          canManage ? (
            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.primary}`}
              onClick={() => setShowCreate(true)}
            >
              <Plus size={16} />
              Create Cycle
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
            aria-label="Dismiss notice"
          >
            <X size={15} />
          </button>
        </div>
      ) : null}

      <section className={styles.statsGrid} aria-label="Appraisal cycle stats">
        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.statBlue}`}>
            <CalendarClock size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Total Cycles</span>
            <strong>{loading ? "—" : stats.total}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.statGreen}`}>
            <Play size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Active Cycles</span>
            <strong>{loading ? "—" : stats.active}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.statAmber}`}>
            <Clock3 size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Draft Cycles</span>
            <strong>{loading ? "—" : stats.draft}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.statPurple}`}>
            <CheckCircle2 size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Forms Completed</span>
            <strong>
              {loading
                ? "—"
                : `${stats.completedAppraisals} / ${stats.totalAppraisals}`}
            </strong>
          </div>
        </article>
      </section>

      <section className={styles.toolbar} aria-label="Appraisal cycle filters">
        <div className={styles.searchBox}>
          <Search size={16} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by cycle name, code, or template..."
            aria-label="Search appraisal cycles"
          />
        </div>

        <select
          className={styles.filterSelect}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          {CYCLE_STATUSES.map((s) => (
            <option key={s} value={s}>
              {formatCycleStatus(s)}
            </option>
          ))}
        </select>

        {appraisalTemplates.length > 0 ? (
          <select
            className={styles.filterSelect}
            value={templateFilter}
            onChange={(e) => setTemplateFilter(e.target.value)}
            aria-label="Filter by appraisal template"
          >
            <option value="">All templates</option>
            {appraisalTemplates.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.name}
              </option>
            ))}
          </select>
        ) : null}
      </section>

      <section className={styles.panel}>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Cycle</th>
                <th>Appraisal Template</th>
                <th>KRA Period Window</th>
                <th>Deadlines</th>
                <th>Completion</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className={styles.emptyCell}>
                    Loading appraisal cycles...
                  </td>
                </tr>
              ) : filteredCycles.length === 0 ? (
                <tr>
                  <td colSpan={7} className={styles.emptyCell}>
                    {hasFilters
                      ? "No appraisal cycles match your filters."
                      : 'No appraisal cycles created yet. Click "Create Cycle" to launch your first review.'}
                  </td>
                </tr>
              ) : (
                filteredCycles.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div className={styles.primaryText}>{c.cycleName}</div>
                      <div className={styles.secondaryText}>{c.cycleCode}</div>
                    </td>
                    <td>
                      <div className={styles.primaryText}>
                        {c.appraisalTemplateName}
                      </div>
                      <div className={styles.secondaryText}>
                        {c.kraWeightage}% KRA · {c.competencyWeightage}% Comp
                      </div>
                    </td>
                    <td>
                      {formatDate(c.kraPeriodStart)} –{" "}
                      {formatDate(c.kraPeriodEnd)}
                    </td>
                    <td>
                      <div className={styles.secondaryText}>
                        Self: {formatDate(c.selfReviewDeadline)}
                      </div>
                      <div className={styles.secondaryText}>
                        Manager: {formatDate(c.managerReviewDeadline)}
                      </div>
                    </td>
                    <td>
                      <div className={styles.primaryText}>
                        {c.completedCount} / {c.appraisalCount} completed
                      </div>
                      <div className={styles.secondaryText}>
                        Awaiting Self: {c.pendingSelfCount} · Manager:{" "}
                        {c.selfSubmittedCount}
                      </div>
                    </td>
                    <td>
                      <span
                        className={`${styles.pill} ${
                          c.status === "ACTIVE"
                            ? styles.pillGreen
                            : c.status === "DRAFT"
                              ? styles.pillAmber
                              : ""
                        }`}
                      >
                        {formatCycleStatus(c.status)}
                      </span>
                    </td>
                    <td>
                      <div className={styles.actionsCell}>
                        <button
                          type="button"
                          className={`${buttonStyles.button} ${buttonStyles.secondary}`}
                          onClick={() => setViewCycle(c)}
                        >
                          <Eye size={14} />
                          View
                        </button>
                        {canManage &&
                        (c.status === "DRAFT" || c.status === "ACTIVE") ? (
                          <button
                            type="button"
                            className={`${buttonStyles.button} ${buttonStyles.secondary}`}
                            onClick={() => setEditCycle(c)}
                          >
                            <Pencil size={14} />
                            Edit
                          </button>
                        ) : null}
                        {canManage && c.status === "DRAFT" ? (
                          <button
                            type="button"
                            className={`${buttonStyles.button} ${buttonStyles.primary}`}
                            disabled={busyId === c.id}
                            onClick={() => handleLaunchDraft(c)}
                          >
                            <Play size={14} />
                            Launch
                          </button>
                        ) : null}
                        {canManage && c.status === "ACTIVE" ? (
                          <button
                            type="button"
                            className={`${buttonStyles.button} ${buttonStyles.secondary}`}
                            disabled={busyId === c.id}
                            onClick={() => handleCloseCycle(c)}
                          >
                            <Lock size={14} />
                            Close
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {canManage && showCreate ? (
        <CreateCycleModal
          appraisalTemplates={appraisalTemplates}
          employees={employees}
          onClose={() => setShowCreate(false)}
          onSaved={handleCreated}
        />
      ) : null}

      {viewCycle ? (
        <CycleDetailsModal
          cycle={viewCycle}
          canManage={canManage}
          onClose={() => setViewCycle(null)}
          onEdit={(selected) => {
            setViewCycle(null);
            setEditCycle(selected);
          }}
        />
      ) : null}

      {canManage && editCycle ? (
        <EditCycleModal
          cycle={editCycle}
          appraisalTemplates={appraisalTemplates}
          onClose={() => setEditCycle(null)}
          onSaved={handleUpdatedCycle}
        />
      ) : null}
    </main>
  );
}

export default AppraisalCycles;
