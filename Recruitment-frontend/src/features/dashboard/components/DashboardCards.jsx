import {
  Users,
  BriefcaseBusiness,
  UserCheck,
  CalendarDays,
  ArrowUpRight,
  ArrowDownRight,
  MoreHorizontal,
} from "lucide-react";

import styles from "../pages/Dashboard.module.css";

const stats = [
  {
    title: "Total Candidates",
    value: "1,248",
    change: "+12.8%",
    trend: "up",
    icon: Users,
    detail: "Compared to last month",
  },
  {
    title: "Active Job Openings",
    value: "32",
    change: "+8.2%",
    trend: "up",
    icon: BriefcaseBusiness,
    detail: "Compared to last month",
  },
  {
    title: "Selected Candidates",
    value: "86",
    change: "+15.4%",
    trend: "up",
    icon: UserCheck,
    detail: "Compared to last month",
  },
  {
    title: "Interviews Scheduled",
    value: "48",
    change: "-4.5%",
    trend: "down",
    icon: CalendarDays,
    detail: "Compared to last month",
  },
];

function DashboardCards() {
  return (
    <section className={styles.statsGrid}>
      {stats.map((item) => {
        const Icon = item.icon;
        const TrendIcon =
          item.trend === "up" ? ArrowUpRight : ArrowDownRight;

        return (
          <div className={styles.statCard} key={item.title}>
            <div className={styles.statTop}>
              <span className={styles.statIcon}>
                <Icon size={21} />
              </span>

              <button className={styles.moreButton}>
                <MoreHorizontal size={20} />
              </button>
            </div>

            <p className={styles.statTitle}>{item.title}</p>
            <h2>{item.value}</h2>

            <div className={styles.statBottom}>
              <span
                className={
                  item.trend === "up"
                    ? styles.trendUp
                    : styles.trendDown
                }
              >
                <TrendIcon size={15} />
                {item.change}
              </span>

              <span className={styles.statDetail}>
                {item.detail}
              </span>
            </div>
          </div>
        );
      })}
    </section>
  );
}

export default DashboardCards;