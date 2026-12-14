
import { useState } from "react";

import {
  Mail,
  Phone,
  MapPin,
  BriefcaseBusiness,
  GraduationCap,
  CalendarDays,
  FileText,
  Clock,
  MessageSquare,
  UserRound,
  Star,
  MoreHorizontal,
  XCircle,
} from "lucide-react";

import styles from "./CandidateProfile.module.css";

const nextStatus = {
  New: "Shortlisted",
  Shortlisted: "In Interview",
  "In Interview": "Offered",
  Offered: "Hired",
};

function CandidateProfile({
  candidate,
  onNextStage,
  onReject,
}) {
  const [activeTab, setActiveTab] = useState("Profile");
  const [isFavorite, setIsFavorite] = useState(false);
  const [note, setNote] = useState("");

  if (!candidate) {
    return (
      <section className={styles.profilePanel}>
        Select a candidate to view details.
      </section>
    );
  }

  const tabs = [
    { name: "Profile", icon: UserRound },
    { name: "Resume", icon: FileText },
    { name: "Activities", icon: Clock },
    { name: "Notes", icon: MessageSquare },
  ];

  const statusClass = candidate.status
    .toLowerCase()
    .replaceAll(" ", "");

  return (
    <section className={styles.profilePanel}>
      <div className={styles.profileHeader}>
        <div
          className={`${styles.avatar} ${
            styles[candidate.color]
          }`}
        >
          {candidate.initials}
        </div>

        <div className={styles.profileHeading}>
          <h2>{candidate.name}</h2>
          <p>{candidate.job} Applicant</p>
        </div>

        <button
          className={styles.iconButton}
          onClick={() => setIsFavorite(!isFavorite)}
          aria-label="Toggle favorite"
        >
          <Star
            size={21}
            fill={isFavorite ? "#e8b744" : "none"}
            color={isFavorite ? "#e8b744" : "#39865e"}
          />
        </button>

        <button className={styles.iconButton}>
          <MoreHorizontal size={21} />
        </button>
      </div>

      <div className={styles.profileTabs}>
        {tabs.map((tab) => {
          const Icon = tab.icon;

          return (
            <button
              key={tab.name}
              className={
                activeTab === tab.name
                  ? styles.activeTab
                  : ""
              }
              onClick={() => setActiveTab(tab.name)}
            >
              <Icon size={17} />
              {tab.name}
            </button>
          );
        })}
      </div>

      {activeTab === "Profile" && (
        <>
          <div className={styles.contactGrid}>
            <div><Mail /><span>{candidate.email}</span></div>
            <div><BriefcaseBusiness /><span>{candidate.experience} Years</span></div>
            <div><Phone /><span>{candidate.phone}</span></div>
            <div><GraduationCap /><span>{candidate.education}</span></div>
            <div><MapPin /><span>{candidate.location}</span></div>
            <div><CalendarDays /><span>Available: {candidate.availability}</span></div>
          </div>

          <div className={styles.profileSection}>
            <h4>Skills</h4>

            <div className={styles.skillList}>
              {candidate.skills.map((skill) => (
                <span key={skill}>{skill}</span>
              ))}
            </div>
          </div>

          <div className={styles.profileSection}>
            <h4>Application Details</h4>

            <div className={styles.applicationDetails}>
              <div>
                <span>Applied For</span>
                <strong>{candidate.job} ({candidate.jobCode})</strong>
              </div>

              <div>
                <span>Applied On</span>
                <strong>{candidate.applied}</strong>
              </div>

              <div>
                <span>Source</span>
                <strong>{candidate.source}</strong>
              </div>

              <div>
                <span>Current Status</span>
                <strong>
                  <span className={`${styles.statusBadge} ${styles[statusClass]}`}>
                    {candidate.status}
                  </span>
                </strong>
              </div>
            </div>
          </div>
        </>
      )}

      {activeTab === "Resume" && (
        <div className={styles.tabContent}>
          <FileText size={40} />
          <h3>Candidate Resume</h3>
          <p>Resume preview will appear here after API integration.</p>
          <button className={styles.secondaryButton}>
            View Resume
          </button>
        </div>
      )}

      {activeTab === "Activities" && (
        <div className={styles.tabContent}>
          <h3>Application Activities</h3>
          <p>Application received: {candidate.applied}</p>
          <p>Current stage: {candidate.status}</p>
          <p>Application source: {candidate.source}</p>
        </div>
      )}

      {activeTab === "Notes" && (
        <div className={styles.notesContent}>
          <h3>Candidate Notes</h3>

          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Write your notes..."
          />

          <p>Notes are currently stored locally in component state.</p>
        </div>
      )}

      <div className={styles.profileActions}>
        {nextStatus[candidate.status] && (
          <button
            className={styles.nextStageButton}
            onClick={onNextStage}
          >
            <CalendarDays size={17} />
            Move to Next Stage
          </button>
        )}

        {candidate.status !== "Rejected" &&
          candidate.status !== "Hired" && (
            <button
              className={styles.rejectButton}
              onClick={onReject}
            >
              <XCircle size={17} />
              Reject
            </button>
          )}
      </div>
    </section>
  );
}

export default CandidateProfile;
