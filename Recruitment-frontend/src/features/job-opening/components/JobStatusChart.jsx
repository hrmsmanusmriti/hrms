
import styles from "../components/JobStatusChart.module.css";

function JobStatusChart() {
  return (
    <section className={styles.panel}>
      <h3>Job Openings by Status</h3>

      <div className={styles.donutLayout}>
        <div className={styles.donut}>
          <div className={styles.donutCenter}>
            <strong>48</strong>
            <span>Openings</span>
          </div>
        </div>

        <div className={styles.legend}>
          <div>
            <i className={styles.activeDot}></i>
            <span>Active</span>
            <strong>32</strong>
            <small>(66.7%)</small>
          </div>

          <div>
            <i className={styles.draftDot}></i>
            <span>Draft</span>
            <strong>8</strong>
            <small>(16.7%)</small>
          </div>

          <div>
            <i className={styles.closedDot}></i>
            <span>Closed</span>
            <strong>8</strong>
            <small>(16.7%)</small>
          </div>
        </div>
      </div>
    </section>
  );
}

export default JobStatusChart;
