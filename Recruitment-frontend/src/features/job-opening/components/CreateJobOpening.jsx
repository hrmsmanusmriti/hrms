
import styles from "./CreateJobOpening.module.css";

function CreateJobOpening({ onClose, onSubmit }) {
  const handleSubmit = (e) => {
    e.preventDefault();

    const formData = new FormData(e.currentTarget);
    const jobData = Object.fromEntries(formData.entries());

    onSubmit(jobData);
  };

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        <div className={styles.header}>
          <div>
            <h2>Create Job Opening</h2>
            <p>Enter the details for the new position.</p>
          </div>

          <button type="button" onClick={onClose}>×</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className={styles.formGrid}>
            <label>
              Job Title *
              <input name="jobTitle" required placeholder="Java Developer" />
            </label>

            <label>
              Department *
              <select name="department" required defaultValue="">
                <option value="" disabled>Select Department</option>
                <option value="IT">IT</option>
                <option value="HR">HR</option>
                <option value="Finance">Finance</option>
                <option value="Marketing">Marketing</option>
              </select>
            </label>

            <label>
              Employment Type *
              <select name="employmentType" required>
                <option value="Full Time">Full Time</option>
                <option value="Part Time">Part Time</option>
                <option value="Contract">Contract</option>
                <option value="Internship">Internship</option>
              </select>
            </label>

            <label>
              Work Location *
              <input name="location" required placeholder="Hyderabad" />
            </label>

            <label>
              Vacancies *
              <input name="vacancies" type="number" min="1" required />
            </label>

            <label>
              Experience Required
              <input name="experience" placeholder="2-5 Years" />
            </label>

            <label>
              Minimum Salary
              <input name="minSalary" type="number" min="0" />
            </label>

            <label>
              Maximum Salary
              <input name="maxSalary" type="number" min="0" />
            </label>

            <label>
              Closing Date *
              <input name="closingDate" type="date" required />
            </label>

            <label>
              Job Status
              <select name="status">
                <option value="Draft">Draft</option>
                <option value="Active">Active</option>
              </select>
            </label>
          </div>

          <label className={styles.fullWidth}>
            Job Description *
            <textarea
              name="description"
              rows="4"
              required
              placeholder="Enter job responsibilities and description..."
            />
          </label>

          <label className={styles.fullWidth}>
            Required Skills
            <textarea
              name="skills"
              rows="3"
              placeholder="Java, Spring Boot, SQL..."
            />
          </label>

          <div className={styles.actions}>
            <button type="button" onClick={onClose}>
              Cancel
            </button>

            <button type="submit" className={styles.submitButton}>
              Save Job Opening
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateJobOpening;
