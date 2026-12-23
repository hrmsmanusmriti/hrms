import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BarChart3,
  ClipboardList,
  FileSpreadsheet,
  Layers,
  TrendingUp,
  UserCheck,
} from "lucide-react";

import PerformanceHeader from "../components/PerformanceHeader";
import {
  formatDate,
  formatWeightage,
  getTotalWeightage,
  TARGET_WEIGHTAGE,
} from "../data/kraTemplates";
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
    inProgress: 0,
    submitted: 0,
    reviewed: 0,
    completed: 0,
    cancelled: 0,
    averageProgress: 0,
  },
  appraisalStats: {
    appraisalTemplatesCount: 0,
    activeCyclesCount: 0,
    totalAppraisals: 0,
    pendingSelf: 0,
    selfSubmitted: 0,
    managerReviewed: 0,
    hrApproved: 0,
    completed: 0,
    avgFinalScore: null,
  },
  recentTemplates: [],
  recentAssignments: [],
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
            recentTemplates: Array.isArray(data.recentTemplates)
              ? data.recentTemplates
              : [],
            recentAssignments: Array.isArray(data.recentAssignments)
              ? data.recentAssignments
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

  function navigatetoassignments(){
    navigate("/hr/performance/assignments");
  }
  function navigatetotemplates(){
    navigate("/hr/performance/templates")
  }

  const {
    stats,
    assignmentStats,
    appraisalStats,
    recentTemplates,
    recentAssignments,
  } = dashboard;

  const activeAssignmentsCount =
    (assignmentStats.assigned || 0) +
    (assignmentStats.inProgress || 0) +
    (assignmentStats.submitted || 0) +
    (assignmentStats.reviewed || 0);

  return (
    <main className={styles.page}>
      <PerformanceHeader
        icon={BarChart3}
        title="Performance Dashboard"
        description="Overview of KRA templates and performance setup (HR Admin)."
        actions={
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.secondary}`}
              onClick={navigatetoassignments}
            >
              <UserCheck size={16} />
              KRA Assignments
            </button>

            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.primary}`}
              onClick={navigatetotemplates}
            >
              <ClipboardList size={16} />
              Manage KRA Templates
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
            <Layers size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>KRA templates</span>
            <strong className={styles.statValue}>
              {loading ? "—" : stats.total}
            </strong>
            <span className={styles.statMeta}>
              {loading
                ? "Loading..."
                : `${stats.predefined} predefined · ${stats.custom} custom · ${stats.departments} roles`}
            </span>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.teal}`}>
            <FileSpreadsheet size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Appraisal templates</span>
            <strong className={styles.statValue}>
              {loading ? "—" : appraisalStats.appraisalTemplatesCount}
            </strong>
            <span className={styles.statMeta}>
              {loading ? "Loading..." : "Configured review rules"}
            </span>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.purple}`}>
            <UserCheck size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Active assignments</span>
            <strong className={styles.statValue}>
              {loading ? "—" : activeAssignmentsCount}
            </strong>
            <span className={styles.statMeta}>
              {loading
                ? "Loading..."
                : `${assignmentStats.completed} completed`}
            </span>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.green}`}>
            <TrendingUp size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Avg completion</span>
            <strong className={styles.statValue}>
              {loading ? "—" : `${assignmentStats.averageProgress}%`}
            </strong>
            <span className={styles.statMeta}>
              {loading
                ? "Loading..."
                : `${assignmentStats.total} total assignments`}
            </span>
          </div>
        </article>
      </section>

      <section className={styles.panel}>
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>KRA Templates Overview</h2>
            <p className={styles.panelSubtitle}>
              Recent templates and their weightage status.
            </p>
          </div>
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
            onClick={() => navigate("/hr/performance/assignments")}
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
            In Progress: {assignmentStats.inProgress}
          </span>
          <span className={styles.summaryPill}>
            Submitted: {assignmentStats.submitted}
          </span>
          <span className={styles.summaryPill}>
            Reviewed: {assignmentStats.reviewed}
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
                      <span className={styles.badgeNeutral}>{item.status}</span>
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
