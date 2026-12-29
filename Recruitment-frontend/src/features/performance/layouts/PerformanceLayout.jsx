import { Outlet, NavLink } from "react-router-dom";
import {
  Award,
  BarChart3,
  CalendarClock,
  ClipboardList,
  FileSpreadsheet,
  LayoutDashboard,
  UserCheck,
} from "lucide-react";

import styles from "./PerformanceLayout.module.css";

const NAV_ITEMS = [
  {
    label: "Performance Dashboard",
    path: "/hr/performance/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "KRA Templates",
    path: "/hr/performance/templates",
    icon: ClipboardList,
  },
  {
    label: "KRA Assignments",
    path: "/hr/performance/assignments",
    icon: UserCheck,
  },
  {
    label: "Appraisal Templates",
    path: "/hr/performance/appraisal-templates",
    icon: FileSpreadsheet,
  },
  {
    label: "Appraisal Cycles",
    path: "/hr/performance/appraisal-cycles",
    icon: CalendarClock,
  },
  {
    label: "Employee Appraisals",
    path: "/hr/performance/appraisals",
    icon: Award,
  },
];

function PerformanceLayout() {
  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <span className={styles.brandIcon}>
            <BarChart3 size={19} />
          </span>

          <div className={styles.brandText}>
            <strong>HR Performance</strong>
            <span>KRA & Appraisal suite</span>
          </div>
        </div>

        <nav className={styles.nav} aria-label="Performance module navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  isActive
                    ? `${styles.navItem} ${styles.active}`
                    : styles.navItem
                }
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className={styles.tip}>
          <strong>Workflow</strong>
          <p>
            1. Set KRA Templates & Assignments. 2. Configure Appraisal Templates. 3. Launch Cycles to generate Appraisals.
          </p>
        </div>
      </aside>

      <div className={styles.content}>
        <Outlet />
      </div>
    </div>
  );
}

export default PerformanceLayout;
