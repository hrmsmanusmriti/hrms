
import {
  BriefcaseBusiness,
  CalendarDays,
  MoreHorizontal,
  Users,
} from "lucide-react";

import styles from "./CandidateList.module.css";

function CandidateList({
  candidates,
  selectedId,
  setSelectedId
}) {
  return (
    <section className={styles.candidatePanel}>
      <div className={styles.candidateHeader}>
        <h3>{candidates.length} Applications</h3>

        <select defaultValue="Latest">
          <option value="Latest">Latest</option>
          <option value="Oldest">Oldest</option>
        </select>
      </div>

      <div className={styles.candidateList}>
        {candidates.map((candidate) => (
          <button
            key={candidate.id}
            className={`${styles.candidateItem} ${
              selectedId === candidate.id
                ? styles.selectedCandidate
                : ""
            }`}
            onClick={() => setSelectedId(candidate.id)}
          >
            <div
              className={`${styles.avatar} ${
                styles[candidate.color]
              }`}
            >
              {candidate.initials}
            </div>

            <div className={styles.candidateInfo}>
              <strong>{candidate.name}</strong>

              <span>
                <BriefcaseBusiness size={14} />
                {candidate.experience} Years Experience
              </span>

              <span>
                <CalendarDays size={14} />
                Applied on {candidate.applied}
              </span>
            </div>

            <span
              className={`${styles.statusBadge} ${
                styles[
                  candidate.status
                    .toLowerCase()
                    .replaceAll(" ", "")
                ]
              }`}
            >
              {candidate.status}
            </span>

            <MoreHorizontal
              size={19}
              className={styles.moreIcon}
            />
          </button>
        ))}

        {candidates.length === 0 && (
          <div className={styles.emptyState}>
            <Users size={30} />
            <p>No applications found.</p>
          </div>
        )}
      </div>
    </section>
  );
}

export default CandidateList;
