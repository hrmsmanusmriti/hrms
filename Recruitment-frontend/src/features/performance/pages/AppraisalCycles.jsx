import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import {
  CalendarClock,
  CheckCircle2,
  CircleAlert,
  CircleCheckBig,
  Info,
  Lock,
  Play,
  Plus,
  X,
} from "lucide-react";

import { formatDate } from "../data/kraTemplates";
import {
  FALLBACK_LABELS,
  formatCycleStatus,
  formatRoleLabel,
} from "../utils/performanceLabels";
import {
  closeAppraisalCycle,
  createAppraisalCycle,
  fetchAppraisalCycles,
  fetchAppraisalTemplates,
  fetchAssignableEmployees,
  getApiErrorMessage,
  launchAppraisalCycle,
} from "../services/performanceApi";
import buttonStyles from "../components/Buttons.module.css";
import Modal from "../components/Modal";
import PerformanceHeader from "../components/PerformanceHeader";
import { canManageAppraisalCycles } from "../utils/performancePermissions";
import styles from "./AppraisalPages.module.css";

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function plusDaysIso(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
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

  const filteredEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    return employees.filter((e) => {
      if (deptFilter !== "all" && e.departmentName !== deptFilter) return false;
      if (empStatusFilter !== "all" && e.status !== empStatusFilter) {
        return false;
      }
      if (!q) return true;
      return [
        e.fullName,
        e.employeeCode,
        e.departmentName,
        formatRoleLabel(e.roleCode),
      ].some((v) => String(v || "").toLowerCase().includes(q));
    });
  }, [employees, empSearch, deptFilter, empStatusFilter]);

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
  const [busyId, setBusyId] = useState(null);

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
              ) : cycles.length === 0 ? (
                <tr>
                  <td colSpan={7} className={styles.emptyCell}>
                    No appraisal cycles created yet. Click &ldquo;Create
                    Cycle&rdquo; to launch your first review.
                  </td>
                </tr>
              ) : (
                cycles.map((c) => (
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
                        {c.status === "CLOSED" ? (
                          <span className={styles.pill}>
                            <CheckCircle2 size={12} /> Closed
                          </span>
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
    </main>
  );
}

export default AppraisalCycles;
