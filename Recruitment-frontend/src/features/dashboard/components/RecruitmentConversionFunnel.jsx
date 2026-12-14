import styles from "../pages/Dashboard.module.css";

const funnel = [
  { stage: "Applied", count: 1248, percentage: 100 },
  { stage: "Screening", count: 856, percentage: 68.6 },
  { stage: "Shortlisted", count: 524, percentage: 42 },
  { stage: "Interview", count: 286, percentage: 22.9 },
  { stage: "Selected", count: 86, percentage: 6.9 },
  { stage: "Hired", count: 52, percentage: 4.2 },
];

function RecruitmentConversionFunnel() {
  return (
    <section className={styles.section}>
      <div className={styles.sectionHeader}>
        <div>
          <h2>Hiring Pipeline</h2>
          <p>Candidate movement across recruitment stages</p>
        </div>

        <span className={styles.periodLabel}>This Month</span>
      </div>

      <div className={styles.funnel}>
        {funnel.map((item, index) => (
          <div className={styles.funnelRow} key={item.stage}>
            <div className={styles.funnelInfo}>
              <span>{item.stage}</span>
              <strong>{item.count.toLocaleString("en-IN")}</strong>
            </div>

            <div className={styles.funnelTrack}>
              <div
                className={`${styles.funnelBar} ${
                  styles[`funnelColor${index}`]
                }`}
                style={{ width: `${item.percentage}%` }}
              />
            </div>

            <span className={styles.funnelPercentage}>
              {item.percentage}%
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

export default RecruitmentConversionFunnel;