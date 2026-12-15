import { Outlet, NavLink } from "react-router-dom";
import { BarChart3, ClipboardList, LayoutDashboard, UserCheck } from "lucide-react";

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
            <span>Employee performance suite</span>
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
          <strong>Getting started</strong>
          <p>
            Set up KRA templates first. They will be used for assignments and performance tracking.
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

