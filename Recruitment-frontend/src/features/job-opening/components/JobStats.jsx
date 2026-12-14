
import {
  BriefcaseBusiness,
  Play,
  Pencil,
  CircleCheck,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";

 import styles from "../components/JobStats.module.css";

const stats = [
  {
    title: "Total Openings",
    value: "48",
    change: "+12%",
    icon: BriefcaseBusiness,
    type: "blue",
  },
  {
    title: "Active Jobs",
    value: "32",
    change: "+14%",
    icon: Play,
    type: "green",
  },
  {
    title: "Draft Jobs",
    value: "08",
    change: "+0%",
    icon: Pencil,
    type: "orange",
  },
  {
    title: "Closed Jobs",
    value: "08",
    change: "-11%",
    icon: CircleCheck,
    type: "purple",
  },
];

function JobStats() {
  return (
    <div className={styles.statsGrid}>
      {stats.map((item) => {
        const Icon = item.icon;
        const isNegative = item.change.startsWith("-");

        return (
          <div className={styles.statItem} key={item.title}>
            <div className={`${styles.statIcon} ${styles[item.type]}`}>
              <Icon size={27} />
            </div>

            <div className={styles.statInfo}>
              <p>{item.title}</p>
              <h2>{item.value}</h2>
            </div>

            <div className={styles.statChange}>
              {isNegative ? (
                <ArrowDownRight size={17} />
              ) : (
                <ArrowUpRight size={17} />
              )}

              <span>{item.change}</span>
              <small>vs last month</small>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default JobStats;
