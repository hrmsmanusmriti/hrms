import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import styles from "./PerformanceCharts.module.css";

const BAND_COLORS = {
  Exceptional: "#2d9a63",
  "Exceeds Expectations": "#4b8be8",
  "Meets Expectations": "#1f9d9d",
  "Needs Improvement": "#e8a849",
  Unsatisfactory: "#d9797d",
  "Pending Rating": "#94a3b8",
};

function DonutCard({ title, subtitle, badge, centerLabel, data, emptyText }) {
  const activeSlices = data.filter((d) => d.value > 0);
  const total = data.reduce((sum, item) => sum + item.value, 0);

  return (
    <section className={styles.chartCard}>
      <div className={styles.chartHeader}>
        <div>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
        {badge ? <span className={styles.chartHeaderMeta}>{badge}</span> : null}
      </div>

      {total === 0 ? (
        <div className={styles.emptyChart}>{emptyText}</div>
      ) : (
        <div className={styles.donutLayout}>
          <div className={styles.donutWrap}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={activeSlices}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius="54%"
                  outerRadius="84%"
                  paddingAngle={2}
                  stroke="#ffffff"
                  strokeWidth={2}
                >
                  {activeSlices.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val, name) => [
                    `${val} (${total > 0 ? Math.round((Number(val) / total) * 100) : 0}%)`,
                    name,
                  ]}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className={styles.donutCenter}>
              <strong>{total}</strong>
              <span>{centerLabel}</span>
            </div>
          </div>

          <div className={styles.legend}>
            {data.map((item) => {
              const pct =
                total > 0 ? ((item.value / total) * 100).toFixed(0) : "0";
              return (
                <div key={item.name} className={styles.legendItem}>
                  <span
                    className={styles.legendDot}
                    style={{ backgroundColor: item.color }}
                  />
                  <span className={styles.legendLabel}>{item.name}</span>
                  <strong className={styles.legendValue}>{item.value}</strong>
                  <span className={styles.legendPct}>({pct}%)</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

function PerformanceCharts({
  appraisalStats,
  assignmentStats,
  ratingBands = [],
  departmentPerformance = [],
}) {
  const appraisalStageData = [
    {
      name: "Awaiting Self",
      value: appraisalStats.pendingSelf || 0,
      color: "#e8a849",
    },
    {
      name: "Manager Review",
      value: appraisalStats.selfSubmitted || 0,
      color: "#4b8be8",
    },
    {
      name: "HR Approval",
      value: appraisalStats.managerReviewed || 0,
      color: "#8b78d6",
    },
    {
      name: "Ready for Ack",
      value: appraisalStats.hrApproved || 0,
      color: "#1f9d9d",
    },
    {
      name: "Completed",
      value: appraisalStats.completed || 0,
      color: "#2d9a63",
    },
  ];

  const kraStatusData = [
    {
      name: "Assigned",
      value: assignmentStats.assigned || 0,
      color: "#4b8be8",
    },
    {
      name: "Acknowledged",
      value: assignmentStats.acknowledged || 0,
      color: "#1f9d9d",
    },
    {
      name: "In Progress",
      value: assignmentStats.inProgress || 0,
      color: "#e8a849",
    },
    {
      name: "Locked",
      value: assignmentStats.locked || 0,
      color: "#8b78d6",
    },
    {
      name: "Completed",
      value: assignmentStats.completed || 0,
      color: "#2d9a63",
    },
    {
      name: "Cancelled",
      value: assignmentStats.cancelled || 0,
      color: "#d9797d",
    },
  ];

  const ratingBandChartData = ratingBands.map((item) => ({
    name: item.band,
    count: item.count,
    color: BAND_COLORS[item.band] || "#6488e7",
  }));

  const deptChartData = departmentPerformance.map((d) => ({
    name: d.departmentName,
    kraProgress: d.avgKraProgress,
    avgScore: d.avgFinalScore ?? 0,
    appraisalsCount: d.appraisalsCount,
    hasScore: d.avgFinalScore !== null,
  }));

  return (
    <div className={styles.chartsGrid}>
      <DonutCard
        title="Appraisal Review Pipeline"
        subtitle="Breakdown of employee appraisals across review stages"
        badge={
          appraisalStats.avgFinalScore !== null
            ? `Avg Score: ${appraisalStats.avgFinalScore}`
            : undefined
        }
        centerLabel="Appraisals"
        data={appraisalStageData}
        emptyText="Launch an Appraisal Cycle to view review pipeline progress."
      />

      <DonutCard
        title="KRA Goal Assignments Status"
        subtitle="Current progress lifecycle across assigned KRA sets"
        badge={`Avg ${assignmentStats.averageProgress}%`}
        centerLabel="Goal Sets"
        data={kraStatusData}
        emptyText="Assign KRA templates to employees to see goal status breakdown."
      />

      <section className={styles.chartCard}>
        <div className={styles.chartHeader}>
          <div>
            <h3>Appraisal Rating Bands</h3>
            <p>Distribution of final performance ratings across cycles</p>
          </div>
          {appraisalStats.completed > 0 ? (
            <span className={styles.chartHeaderMeta}>
              {appraisalStats.completed} Completed
            </span>
          ) : null}
        </div>

        {ratingBandChartData.length === 0 ? (
          <div className={styles.emptyChart}>
            Final rating bands will appear once manager evaluations are submitted.
          </div>
        ) : (
          <div className={styles.barChartWrap}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={ratingBandChartData}
                margin={{ top: 10, right: 12, left: -18, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#edf1f7" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "#5f6f82" }}
                  interval={0}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "#5f6f82" }}
                />
                <Tooltip formatter={(val) => [`${val} employees`, "Count"]} />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={44}>
                  {ratingBandChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className={styles.chartCard}>
        <div className={styles.chartHeader}>
          <div>
            <h3>Department KRA Progress</h3>
            <p>Average KRA completion % and appraisals count by department</p>
          </div>
          <span className={styles.chartHeaderMeta}>
            {deptChartData.length} Department{deptChartData.length === 1 ? "" : "s"}
          </span>
        </div>

        {deptChartData.length === 0 ? (
          <div className={styles.emptyChart}>
            Department performance metrics appear once KRAs or appraisals exist.
          </div>
        ) : (
          <div className={styles.barChartWrap}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={deptChartData}
                margin={{ top: 10, right: 12, left: -14, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#edf1f7" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "#5f6f82" }}
                  interval={0}
                />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: "#5f6f82" }}
                />
                <Tooltip
                  formatter={(val, _name, item) => [
                    `${val}% KRA Progress` +
                      (item?.payload?.hasScore
                        ? ` · Avg Score ${item.payload.avgScore}`
                        : ""),
                    item?.payload?.name || "Department",
                  ]}
                />
                <Bar
                  dataKey="kraProgress"
                  fill="#4b8be8"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={44}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
}

export default PerformanceCharts;
