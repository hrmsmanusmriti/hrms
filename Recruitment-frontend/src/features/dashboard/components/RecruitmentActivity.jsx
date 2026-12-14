import { Clock } from "lucide-react";
import styles from "../pages/Dashboard.module.css";

const interviews = [
  {
    name: "Rahul Sharma",
    position: "Java Developer",
    interviewer: "Ananya Verma",
    time: "10:00 AM",
    type: "Technical",
    status: "Confirmed",
  },
  {
    name: "Priya Reddy",
    position: "React Developer",
    interviewer: "Arjun Kumar",
    time: "11:30 AM",
    type: "HR Round",
    status: "Confirmed",
  },
  {
    name: "Vikram Singh",
    position: "UI/UX Designer",
    interviewer: "Sneha Rao",
    time: "02:00 PM",
    type: "Technical",
    status: "Pending",
  },
];

const applicants = [
  {
    name: "Rahul Sharma",
    email: "rahul@gmail.com",
    position: "Java Developer",
    date: "04 Dec 2026",
    stage: "Interview",
    initials: "RS",
  },
  {
    name: "Priya Reddy",
    email: "priya@gmail.com",
    position: "React Developer",
    date: "04 Dec 2026",
    stage: "Shortlisted",
    initials: "PR",
  },
  {
    name: "Vikram Singh",
    email: "vikram@gmail.com",
    position: "UI/UX Designer",
    date: "03 Dec 2026",
    stage: "Screening",
    initials: "VS",
  },
  {
    name: "Sneha Patel",
    email: "sneha@gmail.com",
    position: "Python Developer",
    date: "03 Dec 2026",
    stage: "Selected",
    initials: "SP",
  },
];

function RecruitmentActivity() {
  return (
    <>
      {/* Upcoming Interviews */}
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <div>
            <h2>Upcoming Interviews</h2>
            <p>Today's scheduled candidate interviews</p>
          </div>

          <button className={styles.viewButton}>View All</button>
        </div>

        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Candidate</th>
                <th>Position</th>
                <th>Interviewer</th>
                <th>Time</th>
                <th>Interview Type</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
              {interviews.map((item) => (
                <tr key={item.name}>
                  <td className={styles.candidateName}>{item.name}</td>
                  <td>{item.position}</td>
                  <td>{item.interviewer}</td>

                  <td>
                    <span className={styles.timeCell}>
                      <Clock size={14} />
                      {item.time}
                    </span>
                  </td>

                  <td>{item.type}</td>

                  <td>
                    <span
                      className={
                        item.status === "Confirmed"
                          ? styles.confirmed
                          : styles.pending
                      }
                    >
                      {item.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Recent Applicants */}
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <div>
            <h2>Recent Applicants</h2>
            <p>Latest candidates added to the recruitment pipeline</p>
          </div>

          <button className={styles.viewButton}>View All</button>
        </div>

        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Candidate</th>
                <th>Email</th>
                <th>Applied Position</th>
                <th>Applied Date</th>
                <th>Current Stage</th>
              </tr>
            </thead>

            <tbody>
              {applicants.map((item) => (
                <tr key={item.email}>
                  <td>
                    <div className={styles.applicantCell}>
                      <span className={styles.avatar}>
                        {item.initials}
                      </span>

                      <strong>{item.name}</strong>
                    </div>
                  </td>

                  <td>{item.email}</td>
                  <td>{item.position}</td>
                  <td>{item.date}</td>

                  <td>
                    <span
                      className={`${styles.stageBadge} ${
                        styles[`badge${item.stage}`]
                      }`}
                    >
                      {item.stage}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

export default RecruitmentActivity;