import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Award,
  BarChart3,
  CalendarClock,
  ClipboardList,
  Clock3,
  TrendingUp,
  UserCheck,
} from "lucide-react";

import PerformanceCharts from "../components/PerformanceCharts";
import PerformanceHeader from "../components/PerformanceHeader";
import {
  formatDate,
  formatWeightage,
  getTotalWeightage,
  TARGET_WEIGHTAGE,
} from "../data/kraTemplates";
import {
  formatAppraisalStatus,
  formatAssignmentStatus,
  formatCycleStatus,
} from "../utils/performanceLabels";
import {
  fetchPerformanceDashboard,
  getApiErrorMessage,
} from "../services/performanceApi";
import buttonStyles from "../components/Buttons.module.css";
import styles from "./PerformanceDashboard.module.css";

const EMPTY_DASHBOARD = {
  stats: {
    total: 0,
    predefined: 0,
    custom: 0,
    totalKras: 0,
    balanced: 0,
    departments: 0,
  },
  assignmentStats: {
    total: 0,
    assigned: 0,
    acknowledged: 0,
    inProgress: 0,
    submitted: 0,
    reviewed: 0,
    locked: 0,
    completed: 0,
    cancelled: 0,
    averageProgress: 0,
  },
  appraisalStats: {
    appraisalTemplatesCount: 0,
    activeCyclesCount: 0,
    totalCyclesCount: 0,
    totalAppraisals: 0,
    pendingSelf: 0,
    selfSubmitted: 0,
    managerReviewed: 0,
    hrApproved: 0,
    completed: 0,
    avgFinalScore: null,
    avgKraScore: null,
    avgCompetencyScore: null,
  },
  ratingBands: [],
  departmentPerformance: [],
  recentTemplates: [],
  recentAssignments: [],
  recentCycles: [],
  recentAppraisals: [],
};

function PerformanceDashboard() {
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState(EMPTY_DASHBOARD);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    fetchPerformanceDashboard()
      .then((data) => {
        if (!cancelled && data) {
          setDashboard({
            stats: data.stats || EMPTY_DASHBOARD.stats,
            assignmentStats:
              data.assignmentStats || EMPTY_DASHBOARD.assignmentStats,
            appraisalStats:
              data.appraisalStats || EMPTY_DASHBOARD.appraisalStats,
            ratingBands: Array.isArray(data.ratingBands) ? data.ratingBands : [],
            departmentPerformance: Array.isArray(data.departmentPerformance)
              ? data.departmentPerformance
              : [],
            recentTemplates: Array.isArray(data.recentTemplates)
              ? data.recentTemplates
              : [],
            recentAssignments: Array.isArray(data.recentAssignments)
              ? data.recentAssignments
              : [],
            recentCycles: Array.isArray(data.recentCycles)
              ? data.recentCycles
              : [],
            recentAppraisals: Array.isArray(data.recentAppraisals)
              ? data.recentAppraisals
              : [],
          });
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            getApiErrorMessage(err, "Unable to load performance dashboard."),
          );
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

  function navigatetoassignments() {
    navigate("/hr/performance/assignments");
  }
  function navigatetotemplates() {
    navigate("/hr/performance/templates");
  }
  function navigatetocycles() {
    navigate("/hr/performance/appraisal-cycles");
  }
  function navigatetoappraisals() {
    navigate("/hr/performance/appraisals");
  }

  const {
    stats,
    assignmentStats,
    appraisalStats,
    ratingBands,
    departmentPerformance,
    recentTemplates,
    recentAssignments,
    recentCycles,
    recentAppraisals,
  } = dashboard;

  const activeAssignmentsCount =
    (assignmentStats.assigned || 0) +
    (assignmentStats.acknowledged || 0) +
    (assignmentStats.inProgress || 0);
  const completedOrLockedAssignments =
    (assignmentStats.locked || 0) + (assignmentStats.completed || 0);
  const pendingAppraisalReviews =
    (appraisalStats.pendingSelf || 0) +
    (appraisalStats.selfSubmitted || 0) +
    (appraisalStats.managerReviewed || 0);

  return (
    <main className={styles.page}>
      <PerformanceHeader
        icon={BarChart3}
        title="Performance Dashboard"
        description="Live overview of appraisal cycles, review progress, rating distribution, and KRA goal completion."
        actions={
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.secondary}`}
              onClick={navigatetocycles}
            >
              <CalendarClock size={16} />
              Appraisal Cycles
            </button>

            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.secondary}`}
              onClick={navigatetoappraisals}
            >
              <Award size={16} />
              Employee Appraisals
            </button>

            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.primary}`}
              onClick={navigatetoassignments}
            >
              <UserCheck size={16} />
              KRA Assignments
            </button>
          </div>
        }
      />

      {error ? (
        <div className={styles.errorBanner} role="alert">
          {error}
        </div>
      ) : null}

      <section className={styles.statsGrid}>
        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.blue}`}>
            <CalendarClock size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Active appraisal cycles</span>
            <strong className={styles.statValue}>
              {loading ? "—" : appraisalStats.activeCyclesCount}
            </strong>
            <span className={styles.statMeta}>
              {loading
                ? "Loading..."
                : `${appraisalStats.totalCyclesCount} total · ${appraisalStats.appraisalTemplatesCount} templates`}
            </span>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.green}`}>
            <Award size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Avg appraisal score</span>
            <strong className={styles.statValue}>
              {loading
                ? "—"
                : appraisalStats.avgFinalScore !== null
                  ? appraisalStats.avgFinalScore
                  : "—"}
            </strong>
            <span className={styles.statMeta}>
              {loading
                ? "Loading..."
                : `${appraisalStats.completed} completed · ${appraisalStats.hrApproved} awaiting ack`}
            </span>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.amber}`}>
            <Clock3 size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Pending reviews</span>
            <strong className={styles.statValue}>
              {loading ? "—" : pendingAppraisalReviews}
            </strong>
            <span className={styles.statMeta}>
              {loading
                ? "Loading..."
                : `${appraisalStats.pendingSelf} self · ${appraisalStats.selfSubmitted} mgr · ${appraisalStats.managerReviewed} HR`}
            </span>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.teal}`}>
            <TrendingUp size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>KRA goal progress</span>
            <strong className={styles.statValue}>
              {loading ? "—" : `${assignmentStats.averageProgress}%`}
            </strong>
            <span className={styles.statMeta}>
              {loading
                ? "Loading..."
                : `${activeAssignmentsCount} active · ${completedOrLockedAssignments} locked/done`}
            </span>
          </div>
        </article>
      </section>

      {!loading ? (
        <PerformanceCharts
          appraisalStats={appraisalStats}
          assignmentStats={assignmentStats}
          ratingBands={ratingBands}
          departmentPerformance={departmentPerformance}
        />
      ) : null}

      <section className={styles.panel}>
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>Appraisal Cycles Overview</h2>
            <p className={styles.panelSubtitle}>
              Active and recent appraisal cycles with employee completion
              counts.
            </p>
          </div>
          <button
            type="button"
            className={`${buttonStyles.button} ${buttonStyles.secondary}`}
            onClick={navigatetocycles}
          >
            View All Cycles
          </button>
        </div>

        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Code</th>
                <th>Cycle</th>
                <th>Appraisal Template</th>
                <th>KRA Period</th>
                <th>Completed</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className={styles.emptyCell}>
                    Loading appraisal cycles...
                  </td>
                </tr>
              ) : recentCycles.length === 0 ? (
                <tr>
                  <td colSpan={6} className={styles.emptyCell}>
                    No appraisal cycles launched yet.
                  </td>
                </tr>
              ) : (
                recentCycles.map((cycle) => (
                  <tr key={cycle.id}>
                    <td>
                      <div className={styles.templateName}>
                        {cycle.cycleCode}
                      </div>
                    </td>
                    <td>
                      <div className={styles.templateName}>
                        {cycle.cycleName}
                      </div>
                    </td>
                    <td>{cycle.appraisalTemplateName}</td>
                    <td>
                      {formatDate(cycle.kraPeriodStart)} –{" "}
                      {formatDate(cycle.kraPeriodEnd)}
                    </td>
                    <td>
                      <span
                        className={
                          cycle.appraisalCount > 0 &&
                          cycle.completedCount === cycle.appraisalCount
                            ? styles.badgeOk
                            : styles.badgeInfo
                        }
                      >
                        {cycle.completedCount} / {cycle.appraisalCount}
                      </span>
                    </td>
                    <td>
                      <span
                        className={
                          cycle.status === "ACTIVE"
                            ? styles.badgeOk
                            : cycle.status === "DRAFT"
                              ? styles.badgeWarn
                              : styles.badgeNeutral
                        }
                      >
                        {formatCycleStatus(cycle.status)}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className={styles.panel}>
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>Recent Employee Appraisals</h2>
            <p className={styles.panelSubtitle}>
              Latest individual evaluations, scores, and rating bands.
            </p>
          </div>
          <button
            type="button"
            className={`${buttonStyles.button} ${buttonStyles.secondary}`}
            onClick={navigatetoappraisals}
          >
            View All Appraisals
          </button>
        </div>

        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Appraisal</th>
                <th>Employee</th>
                <th>Cycle</th>
                <th>KRA / Comp</th>
                <th>Final Rating</th>
                <th>Stage</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className={styles.emptyCell}>
                    Loading appraisals...
                  </td>
                </tr>
              ) : recentAppraisals.length === 0 ? (
                <tr>
                  <td colSpan={6} className={styles.emptyCell}>
                    No employee appraisals generated yet.
                  </td>
                </tr>
              ) : (
                recentAppraisals.map((app) => (
                  <tr key={app.id}>
                    <td>
                      <div className={styles.templateName}>
                        {app.appraisalCode}
                      </div>
                    </td>
                    <td>
                      <div className={styles.templateName}>
                        {app.employeeName}
                      </div>
                      <div className={styles.templateDesc}>
                        {app.employeeCode}
                      </div>
                    </td>
                    <td>{app.cycleName}</td>
                    <td>
                      {app.kraScore !== null || app.competencyScore !== null
                        ? `${app.kraScore ?? "—"} / ${app.competencyScore ?? "—"}`
                        : "—"}
                    </td>
                    <td>
                      {app.finalScore !== null ? (
                        <div>
                          <div className={styles.templateName}>
                            {app.finalScore} / {app.ratingScaleMax}
                          </div>
                          {app.finalRatingBand ? (
                            <div className={styles.templateDesc}>
                              {app.finalRatingBand}
                            </div>
                          ) : null}
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>
                      <span
                        className={
                          app.status === "COMPLETED"
                            ? styles.badgeOk
                            : app.status === "HR_APPROVED" ||
                                app.status === "MANAGER_REVIEWED"
                              ? styles.badgeInfo
                              : styles.badgeWarn
                        }
                      >
                        {formatAppraisalStatus(app.status)}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className={styles.panel}>
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>KRA Templates Overview</h2>
            <p className={styles.panelSubtitle}>
              {stats.total} KRA templates ({stats.predefined} predefined ·{" "}
              {stats.custom} custom · {stats.departments} roles).
            </p>
          </div>
          <button
            type="button"
            className={`${buttonStyles.button} ${buttonStyles.secondary}`}
            onClick={navigatetotemplates}
          >
            <ClipboardList size={16} />
            Manage KRA Templates
          </button>
        </div>

        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Template</th>
                <th>Role</th>
                <th>KRAs</th>
                <th>Total Weightage</th>
                <th>Type</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className={styles.emptyCell}>
                    Loading templates...
                  </td>
                </tr>
              ) : recentTemplates.length === 0 ? (
                <tr>
                  <td colSpan={6} className={styles.emptyCell}>
                    No KRA templates found.
                  </td>
                </tr>
              ) : (
                recentTemplates.map((template) => {
                  const totalWeight = getTotalWeightage(template.kras);
                  const balanced = totalWeight === TARGET_WEIGHTAGE;
                  return (
                    <tr key={template.id}>
                      <td>
                        <div className={styles.templateName}>
                          {template.name}
                        </div>
                        {template.description ? (
                          <div className={styles.templateDesc}>
                            {template.description}
                          </div>
                        ) : null}
                      </td>
                      <td>
                        {template.role ||
                          template.designationTitle ||
                          template.department ||
                          "-"}
                      </td>
                      <td>{template.kras?.length || 0}</td>
                      <td>
                        <span
                          className={
                            balanced ? styles.badgeOk : styles.badgeWarn
                          }
                        >
                          {formatWeightage(totalWeight)}
                        </span>
                      </td>
                      <td>
                        <span
                          className={
                            template.predefined
                              ? styles.badgeNeutral
                              : styles.badgeInfo
                          }
                        >
                          {template.predefined ? "Predefined" : "Custom"}
                        </span>
                      </td>
                      <td>
                        {formatDate(template.updatedAt || template.createdAt)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className={styles.panel}>
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>KRA Assignments Overview</h2>
            <p className={styles.panelSubtitle}>
              Active employee KRA assignments and completion progress.
            </p>
          </div>
          <button
            type="button"
            className={`${buttonStyles.button} ${buttonStyles.secondary}`}
            onClick={navigatetoassignments}
          >
            View All Assignments
          </button>
        </div>

        <div className={styles.assignmentSummaryRow}>
          <span className={styles.summaryPill}>
            Total: {assignmentStats.total}
          </span>
          <span className={styles.summaryPill}>
            Assigned: {assignmentStats.assigned}
          </span>
          <span className={styles.summaryPill}>
            Acknowledged: {assignmentStats.acknowledged}
          </span>
          <span className={styles.summaryPill}>
            In Progress: {assignmentStats.inProgress}
          </span>
          <span className={styles.summaryPill}>
            Locked: {assignmentStats.locked}
          </span>
          <span className={styles.summaryPill}>
            Completed: {assignmentStats.completed}
          </span>
          <span className={styles.summaryPill}>
            Avg Progress: {assignmentStats.averageProgress}%
          </span>
        </div>

        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Code</th>
                <th>Employee</th>
                <th>Template</th>
                <th>Cycle</th>
                <th>Progress</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className={styles.emptyCell}>
                    Loading assignments...
                  </td>
                </tr>
              ) : recentAssignments.length === 0 ? (
                <tr>
                  <td colSpan={6} className={styles.emptyCell}>
                    No KRA assignments created yet.
                  </td>
                </tr>
              ) : (
                recentAssignments.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className={styles.templateName}>
                        {item.assignmentCode}
                      </div>
                    </td>
                    <td>
                      <div className={styles.templateName}>
                        {item.employeeName}
                      </div>
                      <div className={styles.templateDesc}>
                        {item.employeeCode}
                      </div>
                    </td>
                    <td>{item.templateName}</td>
                    <td>{item.reviewCycle}</td>
                    <td>
                      <span
                        className={
                          item.overallProgress >= 100
                            ? styles.badgeOk
                            : styles.badgeInfo
                        }
                      >
                        {item.overallProgress}%
                      </span>
                    </td>
                    <td>
                      <span className={styles.badgeNeutral}>
                        {formatAssignmentStatus(item.status)}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

export default PerformanceDashboard;
