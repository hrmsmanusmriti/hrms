
import {
  BriefcaseBusiness,
  MoreHorizontal,
  ArrowRight,
} from "lucide-react";

import styles from "../components/JobOpeningTable.module.css";

const jobs = [
  {
    title: "Java Developer",
    department: "IT",
    vacancies: 5,
    status: "Active",
    posted: "01 Dec 2026",
    closing: "31 Dec 2026",
  },
  {
    title: "React Developer",
    department: "IT",
    vacancies: 3,
    status: "Active",
    posted: "30 Nov 2026",
    closing: "20 Dec 2026",
  },
  {
    title: "HR Executive",
    department: "HR",
    vacancies: 2,
    status: "Active",
    posted: "28 Nov 2026",
    closing: "18 Dec 2026",
  },
  {
    title: "Python Developer",
    department: "IT",
    vacancies: 4,
    status: "Draft",
    posted: "08 Dec 2026",
    closing: "-",
  },
  {
    title: "UI/UX Designer",
    department: "Design",
    vacancies: 2,
    status: "Closed",
    posted: "01 Nov 2026",
    closing: "10 Nov 2026",
  },
];

function JobOpeningTable() {
  return (
    <section className={styles.tablePanel}>
      <div className={styles.panelHeader}>
        <h3>Recent Job Openings</h3>

        <button className={styles.viewAll}>
          View All <ArrowRight size={16} />
        </button>
      </div>

      <div className={styles.tableScroll}>
        <table>
          <thead>
            <tr>
              <th>Job Title</th>
              <th>Department</th>
              <th>Vacancies</th>
              <th>Status</th>
              <th>Posted On</th>
              <th>Closing On</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {jobs.map((job) => (
              <tr key={job.title}>
                <td>
                  <div className={styles.jobTitle}>
                    <BriefcaseBusiness size={16} />
                    <strong>{job.title}</strong>
                  </div>
                </td>

                <td>{job.department}</td>
                <td>{job.vacancies}</td>

                <td>
                  <span
                    className={`${styles.status} ${
                      styles[job.status.toLowerCase()]
                    }`}
                  >
                    {job.status}
                  </span>
                </td>

                <td>{job.posted}</td>
                <td>{job.closing}</td>

                <td>
                  <button
                    className={styles.actionButton}
                    aria-label={`Actions for ${job.title}`}
                  >
                    <MoreHorizontal size={19} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default JobOpeningTable;
