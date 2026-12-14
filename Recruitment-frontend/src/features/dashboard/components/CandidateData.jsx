
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  LabelList,
} from "recharts";

import { FileText } from "lucide-react";
import styles from "../pages/Dashboard.module.css";

// Candidates by stage
const candidateData = [
  { name: "Applied", value: 1248, color: "#6488E7" },
  { name: "Screening", value: 856, color: "#8B78D6" },
  { name: "Shortlisted", value: 524, color: "#E8A849" },
  { name: "Interview", value: 286, color: "#4BA9A1" },
  { name: "Selected", value: 86, color: "#58A77D" },
  { name: "Rejected", value: 162, color: "#D9797D" },
];

// Offer letter status
const offerData = [
  { name: "Accepted", value: 38, color: "#4DA47C" },
  { name: "Pending", value: 18, color: "#E6A63F" },
  { name: "Rejected", value: 8, color: "#D9797D" },
  { name: "Withdrawn", value: 4, color: "#8793A5" },
];

const totalCandidates = candidateData.reduce(
  (total, item) => total + item.value,
  0
);

const totalOffers = offerData.reduce(
  (total, item) => total + item.value,
  0
);

function CandidateOfferCharts() {
  return (
    <div className={styles.analyticsGrid}>

      {/* CANDIDATES BY STAGE */}
      <section className={styles.analyticsCard}>

        <div className={styles.cardHeader}>
          <h3>Candidates by Stage</h3>
          <p>Current candidate distribution</p>
        </div>

        <div className={styles.candidateContent}>

          <div className={styles.pieWrapper}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={candidateData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius="85%"
                  innerRadius="48%"
                  paddingAngle={1}
                  stroke="#fff"
                  strokeWidth={2}
                >
                  {candidateData.map((item) => (
                    <Cell
                      key={item.name}
                      fill={item.color}
                    />
                  ))}

                </Pie>

                <Tooltip
                  formatter={(value) => [
                    value.toLocaleString(),
                    "Candidates",
                  ]}
                />
              </PieChart>
            </ResponsiveContainer>

            <div className={styles.pieCenter}>
              <strong>{totalCandidates.toLocaleString()}</strong>
              <span>Total Candidates</span>
            </div>
          </div>

          <div className={styles.candidateLegend}>
            {candidateData.map((item) => {
              const percentage = (
                (item.value / totalCandidates) * 100
              ).toFixed(1);

              return (
                <div
                  className={styles.legendRow}
                  key={item.name}
                >
                  <div className={styles.legendName}>
                    <span
                      className={styles.legendDot}
                      style={{ background: item.color }}
                    />

                    <span>{item.name}</span>
                  </div>

                  <strong>
                    {item.value.toLocaleString()}
                  </strong>

                  <span className={styles.percentage}>
                    {percentage}%
                  </span>
                </div>
              );
            })}
          </div>

        </div>
      </section>


      {/* OFFER LETTER STATUS */}
      <section className={styles.analyticsCard}>

        <div className={styles.cardHeader}>
          <h3>Offer Letter Status</h3>
          <p>Overview of issued offer letters</p>
        </div>

        <div className={styles.offerSummary}>
          <div>
            <span>Total Offers</span>
            <strong>{totalOffers}</strong>
          </div>

          <FileText size={27} />
        </div>

        <div className={styles.offerChart}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={offerData}
              margin={{
                top: 25,
                right: 15,
                left: -15,
                bottom: 5,
              }}
            >
              <CartesianGrid
                strokeDasharray="5 5"
                vertical={false}
                stroke="#E5E8EF"
              />

              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#FFFFFF", fontSize: 12 }}
                interval={0}
              />

              <YAxis
                domain={[0, 45]}
                ticks={[0, 10, 20, 30, 40]}
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#FFFFFF", fontSize: 12 }}
              />

              <Tooltip
                formatter={(value) => [
                  value,
                  "Offers",
                ]}
              />

              <Bar
                dataKey="value"
                radius={[7, 7, 0, 0]}
                maxBarSize={65}
              >
                {offerData.map((item) => (
                  <Cell
                    key={item.name}
                    fill={item.color}
                  />
                ))}

                <LabelList
                  dataKey="value"
                  position="top"
                  fill="#26334B"
                  fontSize={14}
                  fontWeight={600}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

      </section>

    </div>
  );
}

export default CandidateOfferCharts;
