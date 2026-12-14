
import { useMemo, useState } from "react";
import {
  Users,
  BriefcaseBusiness,
  Plus,
  Search,
} from "lucide-react";
import ApplicationFilter from "../components/ApplicationFilter";
import CandidateList from "../components/CandidateList";
import CandidateProfile from "../components/CandidateProfile";

import styles from "./JobApplicationDashboard.module.css";

const initialCandidates = [
  {
    id: 1,
    name: "Anil Sharma",
    initials: "AS",
    color: "blue",
    email: "anil@example.com",
    phone: "9876543210",
    experience: 4.2,
    education: "B.Tech",
    location: "Hyderabad",
    availability: "Immediate",
    skills: ["Java", "Spring Boot", "SQL"],
    applied: "08 Dec 2026",
    source: "Career Portal",
    status: "New",
    job: "Java Developer",
    jobCode: "JD-108",
  },
  {
    id: 2,
    name: "Priya Kiran",
    initials: "PK",
    color: "pink",
    email: "priya@example.com",
    phone: "9876543211",
    experience: 3.8,
    education: "B.Tech",
    location: "Bengaluru",
    availability: "15 Days",
    skills: ["React", "JavaScript", "CSS"],
    applied: "07 Dec 2026",
    source: "LinkedIn",
    status: "Shortlisted",
    job: "Java Developer",
    jobCode: "JD-108",
  },
  {
    id: 3,
    name: "Ravi Varma",
    initials: "RV",
    color: "green",
    email: "ravi@example.com",
    phone: "9876543212",
    experience: 5.1,
    education: "MCA",
    location: "Chennai",
    availability: "30 Days",
    skills: ["Java", "Hibernate", "MySQL"],
    applied: "06 Dec 2026",
    source: "Naukri",
    status: "In Interview",
    job: "Java Developer",
    jobCode: "JD-108",
  },
  {
    id: 4,
    name: "Sreeja Kumari",
    initials: "SK",
    color: "purple",
    email: "sreeja@example.com",
    phone: "9876543213",
    experience: 2.9,
    education: "B.Tech",
    location: "Vijayawada",
    availability: "Immediate",
    skills: ["Python", "SQL", "HTML"],
    applied: "05 Dec 2026",
    source: "Career Portal",
    status: "Offered",
    job: "Java Developer",
    jobCode: "JD-108",
  },
  {
    id: 5,
    name: "Mohan Gupta",
    initials: "MG",
    color: "orange",
    email: "mohan@example.com",
    phone: "9876543214",
    experience: 6,
    education: "M.Tech",
    location: "Hyderabad",
    availability: "Immediate",
    skills: ["Java", "Spring", "PostgreSQL"],
    applied: "04 Dec 2026",
    source: "Referral",
    status: "Hired",
    job: "Java Developer",
    jobCode: "JD-108",
  },
  {
    id: 6,
    name: "Neha Reddy",
    initials: "NR",
    color: "teal",
    email: "neha@example.com",
    phone: "9876543215",
    experience: 3.5,
    education: "B.Tech",
    location: "Hyderabad",
    availability: "15 Days",
    skills: ["React", "JavaScript", "Node.js"],
    applied: "04 Dec 2026",
    source: "LinkedIn",
    status: "Rejected",
    job: "Java Developer",
    jobCode: "JD-108",
  },
];

const nextStatus = {
  New: "Shortlisted",
  Shortlisted: "In Interview",
  "In Interview": "Offered",
  Offered: "Hired",
};

function JobApplicationDashboard() {
  const [candidates, setCandidates] = useState(initialCandidates);
  const [selectedId, setSelectedId] = useState(1);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All Applicants");
  const [experience, setExperience] = useState("");
  const [location, setLocation] = useState("");
  const [appliedDate, setAppliedDate] = useState("");
  const [source, setSource] = useState("");

  const filteredCandidates = useMemo(() => {
    return candidates.filter((candidate) => {
      const matchesSearch =
        candidate.name.toLowerCase().includes(search.toLowerCase()) ||
        candidate.email.toLowerCase().includes(search.toLowerCase());

      const matchesStatus =
        statusFilter === "All Applicants" ||
        candidate.status === statusFilter;

      const matchesExperience =
        !experience ||
        (experience === "0-2" && candidate.experience <= 2) ||
        (experience === "2-5" &&
          candidate.experience > 2 &&
          candidate.experience <= 5) ||
        (experience === "5+" && candidate.experience > 5);

      const matchesLocation =
        !location || candidate.location === location;

      const matchesSource =
        !source || candidate.source === source;

      const matchesDate =
        !appliedDate ||
        candidate.applied ===
          new Date(appliedDate + "T00:00:00").toLocaleDateString(
            "en-GB",
            { day: "2-digit", month: "short", year: "numeric" }
          );

      return (
        matchesSearch &&
        matchesStatus &&
        matchesExperience &&
        matchesLocation &&
        matchesSource &&
        matchesDate
      );
    });
  }, [
    candidates,
    search,
    statusFilter,
    experience,
    location,
    appliedDate,
    source,
  ]);

  const selectedCandidate =
    candidates.find((candidate) => candidate.id === selectedId) || null;

  const moveToNextStage = () => {
    if (!selectedCandidate) return;

    const newStatus = nextStatus[selectedCandidate.status];
    if (!newStatus) return;

    setCandidates((previous) =>
      previous.map((candidate) =>
        candidate.id === selectedId
          ? { ...candidate, status: newStatus }
          : candidate
      )
    );
  };

  const rejectCandidate = () => {
    if (!selectedCandidate) return;

    setCandidates((previous) =>
      previous.map((candidate) =>
        candidate.id === selectedId
          ? { ...candidate, status: "Rejected" }
          : candidate
      )
    );
  };

  return (
    <main className={styles.dashboard}>
      <header className={styles.pageHeader}>
        <div className={styles.pageTitle}>
          <Users size={30} />

          <div>
            <h1>Job Applications</h1>
            <p>Review, screen and manage all job applications</p>
          </div>
        </div>

        <div className={styles.headerControls}>
          <div className={styles.jobSelect}>
            <BriefcaseBusiness size={17} />

            <select defaultValue="Java Developer (JD-108)">
              <option>Java Developer (JD-108)</option>
              <option>React Developer (JD-109)</option>
              <option>Python Developer (JD-110)</option>
            </select>
          </div>

          <div className={styles.searchBox}>
            <Search size={17} />
            <input
              placeholder="Search applications..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <button
            className={styles.addButton}
            onClick={() => alert("Add Application feature coming soon")}
          >
            <Plus size={19} />
            Add Application
          </button>
        </div>
      </header>

      <div className={styles.applicationLayout}>
        <ApplicationFilter
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          experience={experience}
          setExperience={setExperience}
          location={location}
          setLocation={setLocation}
          appliedDate={appliedDate}
          setAppliedDate={setAppliedDate}
          source={source}
          setSource={setSource}
        />

        <CandidateList
          candidates={filteredCandidates}
          selectedId={selectedId}
          setSelectedId={setSelectedId}
        />

        <CandidateProfile
          candidate={selectedCandidate}
          onNextStage={moveToNextStage}
          onReject={rejectCandidate}
        />
      </div>
    </main>
  );
}

export default JobApplicationDashboard;
