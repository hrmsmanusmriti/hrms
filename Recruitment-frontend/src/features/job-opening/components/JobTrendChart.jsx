
import styles from "../components/JobTrendChart.module.css";

function JobTrendChart() {
  return (
    <section className={styles.panel}>
      <div className={styles.panelHeader}>
        <h3>Job Opening Trend</h3>

        <select defaultValue="6">
          <option value="3">Last 3 Months</option>
          <option value="6">Last 6 Months</option>
          <option value="12">Last 12 Months</option>
        </select>
      </div>

      <div className={styles.lineChart}>
        <svg viewBox="0 0 340 180" preserveAspectRatio="none">
          {[20, 55, 90, 125, 160].map((y) => (
            <line
              key={y}
              x1="35"
              y1={y}
              x2="330"
              y2={y}
              stroke="#e9edf4"
              strokeDasharray="4 4"
            />
          ))}

          <defs>
            <linearGradient
              id="trendFill"
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop
                offset="0%"
                stopColor="#438fe9"
                stopOpacity=".25"
              />
              <stop
                offset="100%"
                stopColor="#438fe9"
                stopOpacity=".02"
              />
            </linearGradient>
          </defs>

          <path
            d="M35 145 L94 116 L153 112 L212 102 L271 66 L330 40 L330 160 L35 160 Z"
            fill="url(#trendFill)"
          />

          <polyline
            points="35,145 94,116 153,112 212,102 271,66 330,40"
            fill="none"
            stroke="#3988e9"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {[
            [35, 145],
            [94, 116],
            [153, 112],
            [212, 102],
            [271, 66],
            [330, 40],
          ].map(([x, y]) => (
            <circle
              key={x}
              cx={x}
              cy={y}
              r="3.5"
              fill="white"
              stroke="#3988e9"
              strokeWidth="2"
            />
          ))}
        </svg>

        <div className={styles.monthLabels}>
          {["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].map(
            (month) => (
              <span key={month}>{month}</span>
            )
          )}
        </div>
      </div>
    </section>
  );
}

export default JobTrendChart;
