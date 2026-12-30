import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import {
  Award,
  CheckCircle2,
  CircleAlert,
  CircleCheckBig,
  Clock3,
  Eye,
  Info,
  Save,
  Search,
  Send,
  TrendingUp,
  X,
} from "lucide-react";

import { formatDate, formatWeightage } from "../data/kraTemplates";
import {
  formatAppraisalStatus,
  formatRoleLabel,
  getAppraisalNextAction,
  getRatingScaleLabel,
} from "../utils/performanceLabels";
import {
  getEmployeeAppraisalPermissions,
  isHrOrAdminUser,
} from "../utils/performancePermissions";
import {
  acknowledgeAppraisal,
  assignAppraisalReviewer,
  fetchAssignableEmployees,
  fetchEmployeeAppraisals,
  getApiErrorMessage,
  hrApproveAppraisal,
  submitManagerReview,
  submitSelfReview,
} from "../services/performanceApi";
import buttonStyles from "../components/Buttons.module.css";
import Modal from "../components/Modal";
import PerformanceHeader from "../components/PerformanceHeader";
import RatingScalePicker from "../components/RatingScalePicker";
import styles from "./AppraisalPages.module.css";

const APPRAISAL_STATUSES = [
  "PENDING_SELF",
  "SELF_SUBMITTED",
  "MANAGER_REVIEWED",
  "HR_APPROVED",
  "COMPLETED",
];

const WORKFLOW_STEPS = [
  { key: "PENDING_SELF", num: 1, label: "Self-Review" },
  { key: "SELF_SUBMITTED", num: 2, label: "Manager Review" },
  { key: "MANAGER_REVIEWED", num: 3, label: "HR Approval" },
  { key: "COMPLETED", num: 4, label: "Completed" },
];

function getStepIndex(status) {
  if (status === "PENDING_SELF" || status === "DRAFT") return 0;
  if (status === "SELF_SUBMITTED") return 1;
  if (status === "MANAGER_REVIEWED") return 2;
  if (status === "HR_APPROVED") return 3;
  return 4;
}

function AppraisalFormModal({
  appraisal,
  currentUser,
  employees = [],
  onClose,
  onUpdated,
}) {
  const perms = getEmployeeAppraisalPermissions(appraisal, currentUser);
  const {
    isHrOrAdmin,
    isEmployeeSelf,
    canEditSelfReview,
    canEditManagerReview,
    canHrApprove,
    canAcknowledge,
  } = perms;

  const canSelfEdit = canEditSelfReview;
  const canManagerEdit = canEditManagerReview;
  const canChangeReviewer =
    isHrOrAdmin &&
    (appraisal.status === "DRAFT" ||
      appraisal.status === "PENDING_SELF" ||
      appraisal.status === "SELF_SUBMITTED");

  const currentStepIdx = getStepIndex(appraisal.status);
  const showManagerSection =
    canManagerEdit ||
    appraisal.status === "MANAGER_REVIEWED" ||
    appraisal.status === "HR_APPROVED" ||
    appraisal.status === "COMPLETED";
  const showHrSection =
    canHrApprove ||
    appraisal.status === "HR_APPROVED" ||
    appraisal.status === "COMPLETED";

  const allItems = useMemo(
    () => [
      ...(appraisal.kraItems || []),
      ...(appraisal.competencyItems || []),
    ],
    [appraisal],
  );

  const [itemDrafts, setItemDrafts] = useState(() =>
    Object.fromEntries(
      allItems.map((item) => [
        item.id,
        {
          actualAchievement: item.actualAchievement || "",
          selfRating:
            item.selfRating !== null && item.selfRating !== undefined
              ? String(item.selfRating)
              : "",
          selfComments: item.selfComments || "",
          managerRating:
            item.managerRating !== null && item.managerRating !== undefined
              ? String(item.managerRating)
              : "",
          managerComments: item.managerComments || "",
        },
      ]),
    ),
  );

  const [employeeRemarks, setEmployeeRemarks] = useState(
    appraisal.employeeRemarks || "",
  );
  const [managerRemarks, setManagerRemarks] = useState(
    appraisal.managerRemarks || "",
  );
  const [hrRemarks, setHrRemarks] = useState(appraisal.hrRemarks || "");
  const [reviewerId, setReviewerId] = useState(
    appraisal.reviewerId ? String(appraisal.reviewerId) : "",
  );

  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState("");

  const reviewerOptions = useMemo(
    () =>
      employees.filter((emp) => Number(emp.id) !== Number(appraisal.employeeId)),
    [employees, appraisal.employeeId],
  );

  const scaleMin = appraisal.ratingScale?.minValue ?? 1;
  const scaleMax = appraisal.ratingScale?.maxValue ?? 5;

  const updateItemDraft = (itemId, field, value) => {
    setItemDrafts((prev) => ({
      ...prev,
      [itemId]: { ...(prev[itemId] || {}), [field]: value },
    }));
  };

  const handleSelfAction = async (submit) => {
    setBusy(true);
    setModalError("");
    try {
      const updated = await submitSelfReview(appraisal.id, {
        submit,
        remarks: employeeRemarks,
        ratingItems: allItems.map((item) => ({
          id: item.id,
          ...(item.itemType !== "KRA"
            ? {
                actualAchievement:
                  itemDrafts[item.id]?.actualAchievement ?? "",
              }
            : {}),
          rating:
            itemDrafts[item.id]?.selfRating !== ""
              ? Number(itemDrafts[item.id]?.selfRating)
              : null,
          comments: itemDrafts[item.id]?.selfComments ?? "",
        })),
      });
      onUpdated(
        updated,
        submit
          ? "Self-review submitted to your manager."
          : "Self-review draft saved.",
      );
    } catch (err) {
      setModalError(getApiErrorMessage(err, "Unable to save self-review."));
    } finally {
      setBusy(false);
    }
  };

  const handleManagerAction = async (submit) => {
    setBusy(true);
    setModalError("");
    try {
      const updated = await submitManagerReview(appraisal.id, {
        submit,
        remarks: managerRemarks,
        ratingItems: allItems.map((item) => ({
          id: item.id,
          rating:
            itemDrafts[item.id]?.managerRating !== ""
              ? Number(itemDrafts[item.id]?.managerRating)
              : null,
          comments: itemDrafts[item.id]?.managerComments ?? "",
        })),
      });
      onUpdated(
        updated,
        submit
          ? "Manager evaluation submitted for HR approval."
          : "Manager review draft saved.",
      );
    } catch (err) {
      setModalError(getApiErrorMessage(err, "Unable to save manager review."));
    } finally {
      setBusy(false);
    }
  };

  const handleHrApprove = async () => {
    setBusy(true);
    setModalError("");
    try {
      const updated = await hrApproveAppraisal(appraisal.id, {
        hrRemarks,
      });
      onUpdated(updated, "Appraisal approved by HR.");
    } catch (err) {
      setModalError(getApiErrorMessage(err, "Unable to approve appraisal."));
    } finally {
      setBusy(false);
    }
  };

  const handleAcknowledge = async () => {
    setBusy(true);
    setModalError("");
    try {
      const updated = await acknowledgeAppraisal(appraisal.id);
      onUpdated(updated, "Thank you! Your appraisal is now complete.");
    } catch (err) {
      setModalError(
        getApiErrorMessage(err, "Unable to acknowledge appraisal."),
      );
    } finally {
      setBusy(false);
    }
  };

  const handleAssignReviewer = async () => {
    setBusy(true);
    setModalError("");
    try {
      const updated = await assignAppraisalReviewer(
        appraisal.id,
        reviewerId ? Number(reviewerId) : null,
      );
      onUpdated(
        updated,
        updated.reviewerName
          ? `Reviewer updated to ${updated.reviewerName}.`
          : "Reviewer cleared (fallback to HR / Department Manager).",
      );
    } catch (err) {
      setModalError(getApiErrorMessage(err, "Unable to assign reviewer."));
    } finally {
      setBusy(false);
    }
  };

  let guidanceText = "Review completed details below.";
  if (canSelfEdit) {
    guidanceText =
      "Step 1 (Your Self-Review): Review your KRA progress pulled from KRA Assignments, describe examples for behavioral competencies, choose self-ratings, and click Submit Self-Review.";
  } else if (canManagerEdit) {
    guidanceText =
      "Step 2 (Manager Evaluation): Review the employee's achievements and self-ratings, then choose your manager ratings to auto-calculate their final score.";
  } else if (canHrApprove) {
    guidanceText =
      "Step 3 (HR Approval): Review the self and manager evaluations, add optional HR notes, and click Approve Appraisal.";
  } else if (canAcknowledge) {
    guidanceText =
      "Step 4 (Final Acknowledgment): Your appraisal has been approved by HR. Review your final score and click Acknowledge & Complete.";
  } else if (isEmployeeSelf && appraisal.status === "SELF_SUBMITTED") {
    guidanceText = `Your self-review has been submitted and is waiting for ${appraisal.reviewerName || "your Manager / HR"} to complete the manager review.`;
  } else if (isEmployeeSelf && appraisal.status === "MANAGER_REVIEWED") {
    guidanceText =
      "Your manager review is complete. Waiting for final HR/Admin approval before your acknowledgment.";
  }

  const renderSection = (title, hint, weightPct, items) => (
    <div className={styles.stepSection}>
      <div className={styles.stepHeader}>
        <div>
          <h3 className={styles.stepTitle}>{title}</h3>
          <p className={styles.stepHint}>{hint}</p>
        </div>
        <span className={`${styles.pill} ${styles.pillBlue}`}>
          Section Weight: {weightPct}%
        </span>
      </div>

      {items.length === 0 ? (
        <div className={styles.boxSubtle}>
          No KRA assignment matched this cycle window—competencies are weighted
          at 100% automatically.
        </div>
      ) : (
        items.map((item, idx) => {
          const draft = itemDrafts[item.id] || {};
          return (
            <div key={item.id} className={styles.reviewItemCard}>
              <div className={styles.reviewItemHeader}>
                <div>
                  <div className={styles.primaryText}>
                    {idx + 1}. {item.itemTitle}
                  </div>
                  {item.kpiMetric ? (
                    <div className={styles.secondaryText}>
                      <strong>KPI Metric:</strong> {item.kpiMetric}
                    </div>
                  ) : null}
                  {item.targetValue ? (
                    <div className={styles.secondaryText}>
                      <strong>Assigned Target:</strong> {item.targetValue}
                    </div>
                  ) : null}
                  {item.description ? (
                    <div className={styles.secondaryText}>
                      {item.description}
                    </div>
                  ) : null}
                </div>
                <span className={styles.pill}>
                  Weight: {formatWeightage(item.weightage)}
                </span>
              </div>

              {canSelfEdit ? (
                <div className={styles.formGrid}>
                  {item.itemType === "KRA" ? (
                    <div className={`${styles.field} ${styles.fullWidth}`}>
                      <label>Progress from KRA Assignment</label>
                      <div className={styles.boxSubtle}>
                        {item.actualAchievement ||
                          "No KRA progress recorded yet"}
                      </div>
                    </div>
                  ) : (
                    <div className={`${styles.field} ${styles.fullWidth}`}>
                      <label>What did you achieve?</label>
                      <textarea
                        rows={2}
                        disabled={false}
                        value={draft.actualAchievement ?? ""}
                        onChange={(e) =>
                          updateItemDraft(
                            item.id,
                            "actualAchievement",
                            e.target.value,
                          )
                        }
                        placeholder="Summarize concrete examples or behaviors..."
                      />
                    </div>
                  )}

                  <div className={`${styles.field} ${styles.fullWidth}`}>
                    <label>Your Self-Rating</label>
                    <RatingScalePicker
                      scale={appraisal.ratingScale}
                      value={draft.selfRating}
                      onChange={(val) =>
                        updateItemDraft(item.id, "selfRating", val)
                      }
                    />
                  </div>

                  <div className={`${styles.field} ${styles.fullWidth}`}>
                    <label>Self Comments (optional)</label>
                    <input
                      type="text"
                      value={draft.selfComments ?? ""}
                      onChange={(e) =>
                        updateItemDraft(item.id, "selfComments", e.target.value)
                      }
                      placeholder="Any context for your manager..."
                    />
                  </div>
                </div>
              ) : (
                <div className={styles.boxSubtle}>
                  <div>
                    <strong>
                      {item.itemType === "KRA"
                        ? "KRA Progress:"
                        : "Employee Achievement:"}
                    </strong>{" "}
                    {item.actualAchievement || "Not provided"}
                  </div>
                  <div style={{ marginTop: "4px" }}>
                    <strong>Self-Rating:</strong>{" "}
                    {item.selfRating !== null
                      ? getRatingScaleLabel(
                          appraisal.ratingScale,
                          item.selfRating,
                        )
                      : "Not rated"}
                    {item.selfComments ? ` — "${item.selfComments}"` : ""}
                  </div>
                </div>
              )}

              {showManagerSection ? (
                <div className={styles.formGrid}>
                  <div className={`${styles.field} ${styles.fullWidth}`}>
                    <label>Manager Rating</label>
                    <RatingScalePicker
                      scale={appraisal.ratingScale}
                      value={draft.managerRating}
                      disabled={!canManagerEdit}
                      onChange={(val) =>
                        updateItemDraft(item.id, "managerRating", val)
                      }
                    />
                  </div>
                  <div className={`${styles.field} ${styles.fullWidth}`}>
                    <label>Manager Feedback</label>
                    <input
                      type="text"
                      disabled={!canManagerEdit}
                      value={draft.managerComments ?? ""}
                      onChange={(e) =>
                        updateItemDraft(
                          item.id,
                          "managerComments",
                          e.target.value,
                        )
                      }
                      placeholder={
                        canManagerEdit
                          ? "Explain your rating and feedback..."
                          : "No feedback provided"
                      }
                    />
                  </div>
                </div>
              ) : null}
            </div>
          );
        })
      )}
    </div>
  );

  return (
    <Modal
      title={`${appraisal.appraisalCode} · ${appraisal.cycleName}`}
      subtitle={`${appraisal.employeeName} (${appraisal.employeeCode}) · ${appraisal.appraisalTemplateName}`}
      icon={Award}
      size="large"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className={`${buttonStyles.button} ${buttonStyles.secondary}`}
            onClick={onClose}
            disabled={busy}
          >
            Close
          </button>

          {canSelfEdit ? (
            <>
              <button
                type="button"
                className={`${buttonStyles.button} ${buttonStyles.secondary}`}
                disabled={busy}
                onClick={() => handleSelfAction(false)}
              >
                <Save size={14} />
                Save Draft
              </button>
              <button
                type="button"
                className={`${buttonStyles.button} ${buttonStyles.primary}`}
                disabled={busy}
                onClick={() => handleSelfAction(true)}
              >
                <Send size={14} />
                Submit Self-Review
              </button>
            </>
          ) : null}

          {canManagerEdit ? (
            <>
              <button
                type="button"
                className={`${buttonStyles.button} ${buttonStyles.secondary}`}
                disabled={busy}
                onClick={() => handleManagerAction(false)}
              >
                <Save size={14} />
                Save Draft
              </button>
              <button
                type="button"
                className={`${buttonStyles.button} ${buttonStyles.primary}`}
                disabled={busy}
                onClick={() => handleManagerAction(true)}
              >
                <CheckCircle2 size={14} />
                Submit Manager Review
              </button>
            </>
          ) : null}

          {canHrApprove ? (
            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.primary}`}
              disabled={busy}
              onClick={handleHrApprove}
            >
              <CheckCircle2 size={14} />
              Approve Appraisal
            </button>
          ) : null}

          {canAcknowledge ? (
            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.primary}`}
              disabled={busy}
              onClick={handleAcknowledge}
            >
              <CheckCircle2 size={14} />
              Acknowledge & Complete
            </button>
          ) : null}
        </>
      }
    >
      <div className={styles.stepper} aria-label="Appraisal progress">
        {WORKFLOW_STEPS.map((st, idx) => {
          const isDone = idx < currentStepIdx;
          const isActive = idx === currentStepIdx;
          return (
            <div
              key={st.key}
              className={`${styles.stepperItem} ${
                isDone
                  ? styles.stepperDone
                  : isActive
                    ? styles.stepperActive
                    : ""
              }`}
            >
              <span className={styles.stepperNum}>{isDone ? "✓" : st.num}</span>
              <span>{st.label}</span>
            </div>
          );
        })}
      </div>

      <div className={styles.guideBanner}>
        <Info size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
        <span>{guidanceText}</span>
      </div>

      {modalError ? (
        <div className={styles.errorNotice} role="alert">
          <CircleAlert size={16} />
          <span>{modalError}</span>
        </div>
      ) : null}

      <div className={styles.summaryGrid}>
        <div className={styles.summaryCard}>
          <span>Status</span>
          <strong>{formatAppraisalStatus(appraisal.status)}</strong>
        </div>
        <div className={styles.summaryCard}>
          <span>Linked KRA Goals</span>
          <strong>
            {appraisal.kraAssignmentCode || "Competencies Only (100%)"}
          </strong>
        </div>
        <div className={styles.summaryCard}>
          <span>Section Scores (KRA / Comp)</span>
          <strong>
            {appraisal.kraScore !== null ? appraisal.kraScore : "—"} /{" "}
            {appraisal.competencyScore !== null
              ? appraisal.competencyScore
              : "—"}
          </strong>
        </div>
        <div className={styles.summaryCard}>
          <span>Final Score ({scaleMin}–{scaleMax})</span>
          <strong>
            {appraisal.finalScore !== null
              ? `${appraisal.finalScore} · ${appraisal.finalRatingBand || ""}`
              : "Calculated after manager review"}
          </strong>
        </div>
      </div>

      {canChangeReviewer ? (
        <div className={styles.stepSection}>
          <div className={styles.stepHeader}>
            <div>
              <h3 className={styles.stepTitle}>Assigned Reviewer / Manager</h3>
              <p className={styles.stepHint}>
                Current reviewer:{" "}
                <strong>{appraisal.reviewerName || "HR / Unassigned"}</strong>.
                Assign or change the manager who completes Step 2.
              </p>
            </div>
          </div>
          <div className={styles.pickerToolbar}>
            <div className={styles.field} style={{ flex: "1 1 260px" }}>
              <select
                value={reviewerId}
                onChange={(e) => setReviewerId(e.target.value)}
                aria-label="Assigned reviewer"
              >
                <option value="">HR / Unassigned</option>
                {reviewerOptions.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName} ({formatRoleLabel(emp.roleCode)})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.secondary}`}
              disabled={busy}
              onClick={handleAssignReviewer}
            >
              <Save size={14} />
              Update Reviewer
            </button>
          </div>
        </div>
      ) : null}

      {renderSection(
        "Part 1: Dynamic KRA Goals",
        "Goals pulled automatically from your assigned KRAs for this period.",
        appraisal.kraWeightageSnapshot,
        appraisal.kraItems || [],
      )}

      {renderSection(
        "Part 2: Behavioral Competencies",
        "Company-wide behaviors and core values.",
        appraisal.competencyWeightageSnapshot,
        appraisal.competencyItems || [],
      )}

      <div className={styles.stepSection}>
        <div className={styles.stepHeader}>
          <div>
            <h3 className={styles.stepTitle}>Overall Summary & Sign-Off</h3>
          </div>
        </div>
        <div className={styles.formGrid}>
          <div className={styles.field}>
            <label>Employee Overall Comments (optional)</label>
            <textarea
              rows={2}
              disabled={!canSelfEdit}
              value={employeeRemarks}
              onChange={(e) => setEmployeeRemarks(e.target.value)}
            />
          </div>

          {showManagerSection ? (
            <div className={styles.field}>
              <label>Manager Overall Summary</label>
              <textarea
                rows={2}
                disabled={!canManagerEdit}
                value={managerRemarks}
                onChange={(e) => setManagerRemarks(e.target.value)}
              />
            </div>
          ) : null}

          {showHrSection ? (
            <div className={`${styles.field} ${styles.fullWidth}`}>
              <label>HR Approval Notes (optional)</label>
              <textarea
                rows={2}
                disabled={!canHrApprove}
                value={hrRemarks}
                onChange={(e) => setHrRemarks(e.target.value)}
                placeholder={
                  canHrApprove
                    ? "Optional HR notes before finalizing..."
                    : "No HR notes"
                }
              />
            </div>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}

function EmployeeAppraisals() {
  const user = useSelector((state) => state.auth.user);
  const isHrOrAdmin = isHrOrAdminUser(user);
  const [appraisals, setAppraisals] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchEmployeeAppraisals(),
      isHrOrAdmin ? fetchAssignableEmployees() : Promise.resolve([]),
    ])
      .then(([appData, empData]) => {
        if (!cancelled) {
          setAppraisals(appData);
          setEmployees(empData);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            getApiErrorMessage(err, "Unable to load employee appraisals."),
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isHrOrAdmin]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appraisals.filter((item) => {
      if (statusFilter && item.status !== statusFilter) return false;
      if (!q) return true;
      return [
        item.appraisalCode,
        item.employeeName,
        item.employeeCode,
        item.employeeDesignationTitle,
        item.employeeDepartmentName,
        item.cycleName,
        item.appraisalTemplateName,
      ].some((v) => String(v || "").toLowerCase().includes(q));
    });
  }, [appraisals, search, statusFilter]);

  const stats = useMemo(() => {
    const actionRequired = appraisals.filter(
      (a) => getAppraisalNextAction(a, user).urgent,
    ).length;
    const completed = appraisals.filter(
      (a) => a.status === "COMPLETED",
    ).length;
    const scored = appraisals.filter(
      (a) => a.finalScore !== null && a.finalScore !== undefined,
    );
    const avgScore =
      scored.length > 0
        ? (
            scored.reduce((sum, a) => sum + Number(a.finalScore), 0) /
            scored.length
          ).toFixed(2)
        : null;
    return {
      total: appraisals.length,
      actionRequired,
      completed,
      avgScore,
    };
  }, [appraisals, user]);

  const selectedAppraisal = appraisals.find((a) => a.id === selectedId);

  const handleUpdated = (updated, message) => {
    setAppraisals((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item)),
    );
    setNotice(message);
  };

  return (
    <main className={styles.page}>
      <PerformanceHeader
        icon={Award}
        title="Appraisals & Reviews"
        description="Complete your self-review, submit manager evaluations, and view final appraisal ratings."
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

      <section className={styles.statsGrid} aria-label="Employee appraisal stats">
        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.statBlue}`}>
            <Award size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Total Appraisals</span>
            <strong>{loading ? "—" : stats.total}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.statAmber}`}>
            <Clock3 size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Action Required</span>
            <strong>{loading ? "—" : stats.actionRequired}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.statGreen}`}>
            <CheckCircle2 size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Completed</span>
            <strong>{loading ? "—" : stats.completed}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.statPurple}`}>
            <TrendingUp size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Avg Final Score</span>
            <strong>
              {loading ? "—" : stats.avgScore !== null ? stats.avgScore : "—"}
            </strong>
          </div>
        </article>
      </section>

      <section className={styles.toolbar}>
        <div className={styles.searchBox}>
          <Search size={16} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by employee, appraisal code, or cycle..."
          />
        </div>

        <select
          className={styles.filterSelect}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All stages</option>
          {APPRAISAL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {formatAppraisalStatus(s)}
            </option>
          ))}
        </select>
      </section>

      <section className={styles.panel}>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Appraisal</th>
                <th>Employee</th>
                <th>Cycle & Template</th>
                <th>KRA Goals</th>
                <th>Final Rating</th>
                <th>Stage</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className={styles.emptyCell}>
                    Loading appraisals...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className={styles.emptyCell}>
                    No appraisals available yet.
                  </td>
                </tr>
              ) : (
                filtered.map((a) => {
                  const nextAction = getAppraisalNextAction(a, user);
                  return (
                    <tr key={a.id}>
                      <td>
                        <div className={styles.primaryText}>
                          {a.appraisalCode}
                        </div>
                        <div className={styles.secondaryText}>
                          Due {formatDate(a.selfReviewDeadline)}
                        </div>
                      </td>
                      <td>
                        <div className={styles.primaryText}>
                          {a.employeeName}
                        </div>
                        <div className={styles.secondaryText}>
                          {a.employeeCode} · {a.employeeDepartmentName}
                        </div>
                        <div className={styles.secondaryText}>
                          Reviewer: {a.reviewerName || "HR / Unassigned"}
                        </div>
                      </td>
                      <td>
                        <div className={styles.primaryText}>{a.cycleName}</div>
                        <div className={styles.secondaryText}>
                          {a.appraisalTemplateName}
                        </div>
                      </td>
                      <td>
                        <span className={styles.pill}>
                          {a.kraAssignmentCode || "Competencies Only"}
                        </span>
                      </td>
                      <td>
                        {a.finalScore !== null ? (
                          <div>
                            <strong className={styles.primaryText}>
                              {a.finalScore} / {a.ratingScale?.maxValue ?? 5}
                            </strong>
                            <div className={styles.secondaryText}>
                              {a.finalRatingBand}
                            </div>
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>
                        <span
                          className={`${styles.pill} ${
                            a.status === "COMPLETED"
                              ? styles.pillGreen
                              : a.status === "HR_APPROVED"
                                ? styles.pillBlue
                                : a.status === "MANAGER_REVIEWED"
                                  ? styles.pillPurple
                                  : styles.pillAmber
                          }`}
                        >
                          {formatAppraisalStatus(a.status)}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`${buttonStyles.button} ${
                            nextAction.urgent
                              ? buttonStyles.primary
                              : buttonStyles.secondary
                          }`}
                          onClick={() => setSelectedId(a.id)}
                        >
                          <Eye size={14} />
                          {nextAction.label}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selectedAppraisal ? (
        <AppraisalFormModal
          key={`${selectedAppraisal.id}-${selectedAppraisal.updatedAt}`}
          appraisal={selectedAppraisal}
          currentUser={user}
          employees={employees}
          onClose={() => setSelectedId(null)}
          onUpdated={handleUpdated}
        />
      ) : null}
    </main>
  );
}

export default EmployeeAppraisals;
