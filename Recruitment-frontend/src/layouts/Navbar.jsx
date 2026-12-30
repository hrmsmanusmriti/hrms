
import { useState } from "react";
import { useDispatch } from "react-redux";
import { logoutThunk } from "../redux/authSlice";
import { NavLink, useNavigate } from "react-router-dom";

import {
  LayoutDashboard,
  BriefcaseBusiness,
  Users,
  CalendarDays,
  FileText,
  BarChart3,
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  X,
  UserRound,
  ClipboardList,
  UserCheck,
  Award,
} from "lucide-react";

import styles from "./Navbar.module.css";

const HR_ADMIN_NAVIGATION = [
  {
    name: "Dashboard",
    path: "/hr-admin/dashboard",
    icon: LayoutDashboard,
    end: true,
  },
  {
    name: "Requisitions",
    path: "/hr-admin/requisitions",
    icon: ClipboardList,
  },
  {
    name: "Job Openings",
    path: "/hr-admin/jobs",
    icon: BriefcaseBusiness,
  },
  {
    name: "Applications",
    path: "/hr-admin/applications",
    icon: Users,
  },
  {
    name: "Performance",
    path: "/hr/performance",
    icon: BarChart3,
  },
];

// Role-based navigation configuration
const ROLE_NAVIGATION = {
  ADMIN: HR_ADMIN_NAVIGATION,
  HR_ADMIN: HR_ADMIN_NAVIGATION,

  DEPT_MANAGER: [
    {
      name: "Dashboard",
      path: "/department-manager/dashboard",
      icon: LayoutDashboard,
      end: true,
    },
    {
      name: "My Requisitions",
      path: "/department-manager/requisitions",
      icon: ClipboardList,
    },
    {
      name: "KRA Goals",
      path: "/department-manager/kra-goals",
      icon: UserCheck,
    },
    {
      name: "Appraisals",
      path: "/department-manager/appraisals",
      icon: Award,
    },
  ],

  INTERVIEWER: [
    {
      name: "Dashboard",
      path: "/interviewer/dashboard",
      icon: LayoutDashboard,
      end: true,
    },
    {
      name: "My Interviews",
      path: "/interviewer/interviews",
      icon: CalendarDays,
    },
    {
      name: "Interview Feedback",
      path: "/interviewer/feedback",
      icon: FileText,
    },
    {
      name: "My KRA Goals",
      path: "/interviewer/kra-goals",
      icon: UserCheck,
    },
    {
      name: "My Appraisals",
      path: "/interviewer/appraisals",
      icon: Award,
    },
  ],

  EMPLOYEE: [
    {
      name: "Dashboard",
      path: "/employee/dashboard",
      icon: LayoutDashboard,
      end: true,
    },
    {
      name: "My Profile",
      path: "/employee/profile",
      icon: UserRound,
    },
    {
      name: "Notifications",
      path: "/employee/notifications",
      icon: Bell,
    },
    {
      name: "My KRA Goals",
      path: "/employee/kra-goals",
      icon: UserCheck,
    },
    {
      name: "My Appraisals",
      path: "/employee/appraisals",
      icon: Award,
    },
  ],
};

function Navbar() {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  // Read logged-in user
  let user;

  try {
    user = JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    user = {};
  }

  const roleCode = user.roleCode || "";

  // Get navigation according to user role
  const navigation = ROLE_NAVIGATION[roleCode] || [];

  const fullName = user.fullName || user.name || "User";

  const roleLabels = {
    ADMIN: "Admin",
    HR_ADMIN: "HR Admin",
    DEPT_MANAGER: "Department Manager",
    INTERVIEWER: "Interviewer",
    EMPLOYEE: "Employee",
  };

  const roleLabel = roleLabels[roleCode] || roleCode || "User";

  const initials = fullName
    .split(" ")
    .filter(Boolean)
    .map((name) => name[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const handleLogout = async () => {
    try {
      await dispatch(logoutThunk()).unwrap();
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      localStorage.removeItem("user");
      setMenuOpen(false);
      setProfileOpen(false);
      navigate("/login", { replace: true });
    }
  };

  return (
    <header className={styles.navbar}>
      {/* Logo */}
      <div
        className={styles.logo}
        onClick={() => navigate(navigation[0]?.path || "/login")}
        role="button"
      >
        <div className={styles.logoIcon}>
          <BriefcaseBusiness size={22} />
        </div>

        <div>
          <h2>RecruitPro</h2>
          <span>Recruitment Management</span>
        </div>
      </div>

      {/* Mobile Menu */}
      <button
        className={styles.mobileMenu}
        onClick={() => setMenuOpen(!menuOpen)}
        aria-label="Toggle navigation"
      >
        {menuOpen ? <X size={22} /> : <Menu size={22} />}
      </button>

      {/* Role-based Navigation */}
      <nav
        className={`${styles.navLinks} ${
          menuOpen ? styles.showMenu : ""
        }`}
      >
        {navigation.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.name}
              to={item.path}
              end={item.end}
              className={({ isActive }) =>
                isActive
                  ? `${styles.navLink} ${styles.active}`
                  : styles.navLink
              }
              onClick={() => setMenuOpen(false)}
            >
              <Icon size={17} />
              <span>{item.name}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Right Actions */}
      <div className={styles.navActions}>
        <button
          type="button"
          className={styles.notification}
          aria-label="Notifications"
          title="Notifications"
          onClick={() => {
            const notificationPath =
              roleCode === "EMPLOYEE"
                ? "/employee/notifications"
                : null;

            if (notificationPath) {
              navigate(notificationPath);
            }
          }}
        >
          <Bell size={20} />
          <span className={styles.notificationDot}></span>
        </button>

        {/* Profile */}
        <div className={styles.profileContainer}>
          <button
            type="button"
            className={styles.profileButton}
            onClick={() => setProfileOpen(!profileOpen)}
          >
            <div className={styles.avatar}>
              {initials || "U"}
            </div>

            <div className={styles.profileInfo}>
              <strong>{fullName}</strong>
              <span>{roleLabel}</span>
            </div>

            <ChevronDown size={16} />
          </button>

          {profileOpen && (
            <div className={styles.profileDropdown}>
              <div className={styles.dropdownUser}>
                <strong>{fullName}</strong>
                <span>{user.email || ""}</span>
                <span>{roleLabel}</span>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className={styles.logoutButton}
              >
                <LogOut size={17} />
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default Navbar;
