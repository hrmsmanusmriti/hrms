import { useState } from "react";
import { X } from "lucide-react";
import styles from "./KraForm.module.css";

const emptyForm = {
  title: "",
  description: "",
  department: "",
  designation: "",
  weightage: "",
  metric: "",
  status: "ACTIVE",
};

function KraForm({ initialValue, onClose, onSave }) {
  const isEdit = Boolean(initialValue);
  const [form, setForm] = useState(() => ({
    ...emptyForm,
    ...(initialValue || {}),
    weightage:
      initialValue?.weightage === 0 || initialValue?.weightage
        ? String(initialValue.weightage)
        : "",
  }));

  const handleChange = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({
      title: form.title,
      description: form.description.trim(),
      department: form.department.trim(),
      designation: form.designation.trim(),
      weightage: form.weightage === "" ? 0 : Number(form.weightage),
      metric: form.metric.trim(),
      status: form.status,
    });
  };

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true">
      <div className={styles.modal}>
        <div className={styles.header}>
          <div>
            <h2>{isEdit ? "Edit KRA" : "Create KRA"}</h2>
            <p>Define a Key Result Area for performance tracking.</p>
          </div>
          <button type="button" className={styles.closeButton} onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.grid}>
            <label className={styles.field}>
              <span>KRA Title <span className={styles.required}>*</span></span>
              <input
                type="text"
                value={form.title}
                onChange={(e) => handleChange("title", e.target.value)}
                placeholder="e.g. Recruitment Turnaround Time"
                required
              />
            </label>

            <label className={styles.field}>
              <span>Status</span>
              <select value={form.status} onChange={(e) => handleChange("status", e.target.value)}>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </label>

            <label className={`${styles.field} ${styles.fullWidth}`}>
              <span>Description</span>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => handleChange("description", e.target.value)}
                placeholder="Describe the objective of this KRA"
              />
            </label>

            <label className={styles.field}>
              <span>Department</span>
              <input
                type="text"
                value={form.department}
                onChange={(e) => handleChange("department", e.target.value)}
                placeholder="e.g. Human Resources"
              />
            </label>

            <label className={styles.field}>
              <span>Designation / Role</span>
              <input
                type="text"
                value={form.designation}
                onChange={(e) => handleChange("designation", e.target.value)}
                placeholder="e.g. HR Manager"
              />
            </label>

            <label className={styles.field}>
              <span>Weightage (%)</span>
              <input
                type="number"
                min="0"
                max="100"
                step="1"
                value={form.weightage}
                onChange={(e) => handleChange("weightage", e.target.value)}
                placeholder="e.g. 20"
              />
            </label>

            <label className={styles.field}>
              <span>KPI / Measurement Metric</span>
              <input
                type="text"
                value={form.metric}
                onChange={(e) => handleChange("metric", e.target.value)}
                placeholder="e.g. Average time-to-hire <= 30 days"
              />
            </label>
          </div>

          <div className={styles.actions}>
            <button type="button" className={styles.cancelButton} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={styles.saveButton}>
              {isEdit ? "Update KRA" : "Save KRA"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default KraForm;
