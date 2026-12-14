import styles from "./HiringPipeline.module.css";

const pipeline = [
  { label: "Applied", value: 368, color: "#3988e9" },
  { label: "Screened", value: 220, color: "#22b6b5" },
  { label: "Interviewed", value: 96, color: "#56c995" },
  { label: "Offered", value: 48, color: "#f2b84b" },
  { label: "Hired", value: 32, color: "#9570e9" },
];

function HiringPipeline() {
  return (
    <section className={styles.pipelinePanel}>
      <h3>Hiring Pipeline (All Jobs)</h3>

      <div className={styles.pipelineContent}>
        <div className={styles.funnel}>
          {pipeline.map((item, index) => (
            <div
              key={item.label}
              className={styles.funnelStage}
              style={{
                width: `${100 - index * 12}%`,
                background: item.color,
              }}
            >
              {item.value}
            </div>
          ))}
        </div>

        <div className={styles.pipelineLegend}>
          {pipeline.map((item) => (
            <div key={item.label}>
              <i style={{ background: item.color }} />
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default HiringPipeline;