import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Layers,
  ListChecks,
  Sparkles,
} from "lucide-react";

import PerformanceHeader from "../components/PerformanceHeader";
import {
  formatDate,
  formatWeightage,
  getDepartments,
  getTotalWeightage,
  loadTemplates,
  TARGET_WEIGHTAGE,
} from "../data/kraTemplates";
import buttonStyles from "../components/Buttons.module.css";
import styles from "./PerformanceDashboard.module.css";

function PerformanceDashboard() {
  const navigate = useNavigate();
  const templates = useMemo(() => loadTemplates(), []);

  const stats = useMemo(() => {
    const total = templates.length;
    const predefined = templates.filter((t) => t.predefined).length;
    const custom = total - predefined;
    const totalKras = templates.reduce((sum, t) => sum + (t.kras?.length || 0), 0);
    const balanced = templates.filter(
      (t) => (t.kras?.length || 0) > 0 && getTotalWeightage(t.kras) === TARGET_WEIGHTAGE,
    ).length;
    const departments = getDepartments(templates).length;
    return { total, predefined, custom, totalKras, balanced, departments };
  }, [templates]);

  const recentTemplates = useMemo(() => {
    return [...templates]
      .sort((a, b) => String(b.updatedAt || b.createdAt || "").localeCompare(String(a.updatedAt || a.createdAt || "")))
      .slice(0, 6);
  }, [templates]);

  return (
    <main className={styles.page}>
      <PerformanceHeader
        icon={BarChart3}
        title="Performance Dashboard"
        description="Overview of KRA templates and performance setup (HR Admin)."
        actions={
          <button
            type="button"
            className={`${buttonStyles.button} ${buttonStyles.primary}`}
            onClick={() => navigate("/hr/performance/templates")}
          >
            <ClipboardList size={16} />
            Manage KRA Templates
          </button>
        }
      />

      <section className={styles.statsGrid}>
        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.blue}`}>
            <Layers size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Total templates</span>
            <strong className={styles.statValue}>{stats.total}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.purple}`}>
            <ClipboardList size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Predefined</span>
            <strong className={styles.statValue}>{stats.predefined}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.green}`}>
            <Sparkles size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Custom templates</span>
            <strong className={styles.statValue}>{stats.custom}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.amber}`}>
            <ListChecks size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Total KRA tasks</span>
            <strong className={styles.statValue}>{stats.totalKras}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.teal}`}>
            <CheckCircle2 size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Balanced (100%)</span>
            <strong className={styles.statValue}>{stats.balanced}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.slate}`}>
            <BarChart3 size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Departments covered</span>
            <strong className={styles.statValue}>{stats.departments}</strong>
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
                <th>Department</th>
                <th>KRAs</th>
                <th>Total Weightage</th>
                <th>Type</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {recentTemplates.length === 0 ? (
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
                        <div className={styles.templateName}>{template.name}</div>
                        {template.description ? (
                          <div className={styles.templateDesc}>{template.description}</div>
                        ) : null}
                      </td>
                      <td>{template.department || "-"}</td>
                      <td>{template.kras?.length || 0}</td>
                      <td>
                        <span className={balanced ? styles.badgeOk : styles.badgeWarn}>
                          {formatWeightage(totalWeight)}
                        </span>
                      </td>
                      <td>
                        <span className={template.predefined ? styles.badgeNeutral : styles.badgeInfo}>
                          {template.predefined ? "Predefined" : "Custom"}
                        </span>
                      </td>
                      <td>{formatDate(template.updatedAt || template.createdAt)}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

export default PerformanceDashboard;
