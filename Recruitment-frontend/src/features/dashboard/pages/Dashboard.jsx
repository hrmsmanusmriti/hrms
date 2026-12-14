
import { useEffect } from "react";
import { CalendarDays, FileText } from "lucide-react";
import { useSelector, useDispatch } from "react-redux";

import styles from "./Dashboard.module.css";

import DashboardCards from "../components/DashboardCards";
import RecruitmentAnalytics from "../components/CandidateData.jsx";
import RecruitmentActivity from "../components/RecruitmentActivity";
import RecruitmentConversionFunnel from "../components/RecruitmentConversionFunnel";

import { getInternalMeThunk } from "../../../redux/authSlice";

function Dashboard() {
  const dispatch = useDispatch();

  // Get employee details from Redux
  const user = useSelector((state) => state.auth.user);
  const isAuthenticated = useSelector(
    (state) => state.auth.isAuthenticated
  );

  // Fetch employee profile from backend
  useEffect(() => {
    if (isAuthenticated && localStorage.getItem("accessToken")) {
      dispatch(getInternalMeThunk());
    }
  }, [dispatch, isAuthenticated]);

  return (
    <>


      <div className={styles.dashboard}>
        <div className={styles.header}>
          <div>
            <span className={styles.breadcrumb}>
              Overview / Dashboard
            </span>

            <h1>Recruitment Dashboard</h1>

            <p>
              Welcome back, {user?.fullName || "Recruitment Team"}.
              Here's your recruitment overview.
            </p>
          </div>

          <div className={styles.headerActions}>
            <span className={styles.dateLabel}>
              <CalendarDays size={16} />
              December 2026
            </span>

            <button className={styles.reportButton}>
              <FileText size={16} />
              View Reports
            </button>
          </div>
        </div>

        <DashboardCards />

        <RecruitmentConversionFunnel />

        <RecruitmentAnalytics />

        <RecruitmentActivity />
      </div>
    </>
  );
}

export default Dashboard;
