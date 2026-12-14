
import styles from "./ApplicationFilter.module.css";

const statusCounts = [
  { label: "New", count: 142 },
  { label: "Shortlisted", count: 82 },
  { label: "In Interview", count: 46 },
  { label: "Offered", count: 28 },
  { label: "Hired", count: 18 },
  { label: "Rejected", count: 40 },
];

function ApplicationFilter({
  statusFilter,
  setStatusFilter,
  experience,
  setExperience,
  location,
  setLocation,
  appliedDate,
  setAppliedDate,
  source,
  setSource,
}) {
  const clearFilters = () => {
    setStatusFilter("All Applicants");
    setExperience("");
    setLocation("");
    setAppliedDate("");
    setSource("");
  };

  return (
    <aside className={styles.filterPanel}>
      <div className={styles.filterHeader}>
        <h3>Filters</h3>
        <button onClick={clearFilters}>Clear All</button>
      </div>

      <div className={styles.filterGroup}>
        <h4>Application Status</h4>

        <label className={styles.filterOption}>
          <input
            type="radio"
            name="status"
            checked={statusFilter === "All Applicants"}
            onChange={() => setStatusFilter("All Applicants")}
          />
          <span>All Applicants</span>
          <strong>356</strong>
        </label>

        {statusCounts.map((item) => (
          <label className={styles.filterOption} key={item.label}>
            <input
              type="radio"
              name="status"
              checked={statusFilter === item.label}
              onChange={() => setStatusFilter(item.label)}
            />
            <span>{item.label}</span>
            <strong>{item.count}</strong>
          </label>
        ))}
      </div>

      <details className={styles.accordion}>
        <summary>Experience</summary>

        <select
          value={experience}
          onChange={(e) => setExperience(e.target.value)}
        >
          <option value="">All Experience</option>
          <option value="0-2">0 - 2 Years</option>
          <option value="2-5">2 - 5 Years</option>
          <option value="5+">5+ Years</option>
        </select>
      </details>

      <details className={styles.accordion}>
        <summary>Location</summary>

        <select
          value={location}
          onChange={(e) => setLocation(e.target.value)}
        >
          <option value="">All Locations</option>
          <option value="Hyderabad">Hyderabad</option>
          <option value="Bengaluru">Bengaluru</option>
          <option value="Chennai">Chennai</option>
          <option value="Vijayawada">Vijayawada</option>
        </select>
      </details>

      <div className={styles.dateFilter}>
        <label htmlFor="appliedDate">Applied Date</label>

        <input
          id="appliedDate"
          type="date"
          value={appliedDate}
          onChange={(e) => setAppliedDate(e.target.value)}
        />
      </div>

      <details className={styles.accordion}>
        <summary>Source</summary>

        <select
          value={source}
          onChange={(e) => setSource(e.target.value)}
        >
          <option value="">All Sources</option>
          <option value="Career Portal">Career Portal</option>
          <option value="LinkedIn">LinkedIn</option>
          <option value="Naukri">Naukri</option>
          <option value="Referral">Referral</option>
        </select>
      </details>
    </aside>
  );
}

export default ApplicationFilter;
