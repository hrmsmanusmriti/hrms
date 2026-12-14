
import { BriefcaseBusiness, Plus } from "lucide-react";
import { useState } from "react";
import CreateJobOpening from "../components/CreateJobOpening";
import JobStats from "../components/JobStats";
import JobStatusChart from "../components/JobStatusChart";
import DepartmentChart from "../components/DepartmentChart";
import JobTrendChart from "../components/JobTrendChart";
import JobOpeningTable from "../components/JobOpeningTable";
import HiringPipeline from "../components/HiringPipeline";
import styles from "./JobOpeningDashboard.module.css";

function JobOpeningDashboard() {
  const [showCreateForm, setShowCreateForm] = useState(false);

  const handleCreateJob = (jobData) => {
    console.log("New Job Opening:", jobData);
    setShowCreateForm(false);
  };
  return (
    <main className={styles.dashboard}>
      {/* Dashboard Header */}
      <header className={styles.heading}>
        <div>
          <h1>
            <BriefcaseBusiness size={30} />
            Job Opening Dashboard
          </h1>

          <p>
            Track and manage all job openings, hiring progress and status.
          </p>
        </div>
           
        <button className={styles.createButton} onClick={() => setShowCreateForm(true)}>
          + Create Job Opening
        </button>
      </header>

      {/* Statistics */}
      <JobStats />

      {/* Analytics Section */}
      <div className={styles.analyticsGrid}>
        <JobStatusChart />
        <DepartmentChart />
        <JobTrendChart />
      </div>

      {/* Bottom Section */}
      <div className={styles.bottomGrid}>
        <JobOpeningTable />
        <HiringPipeline />
      </div>
      {showCreateForm && (
        <CreateJobOpening
          onClose={() => setShowCreateForm(false)}
          onSubmit={handleCreateJob}
        />
      )}
    </main>
  );
}

export default JobOpeningDashboard;
