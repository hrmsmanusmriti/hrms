
import { useEffect, useState } from "react";

import modal from "../../job-opening/components/CreateJobOpening.module.css";
import {
  createRequisition,
  fetchRequisitionLookups,
} from "../../job-opening/services/jobOpeningApi";
import { getApiErrorMessage } from "../../../utils/apiClient";

// Get today's date in YYYY-MM-DD format
const todayIso = () => {
  const today = new Date();

  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

// Convert optional values into numbers
const optionalNumber = (v) =>
  v === undefined || String(v).trim() === ""
    ? undefined
    : Number(v);

function CreateRequisition({
  isHrAdmin,
  defaultDepartmentId,
  onClose,
  onCreated,
}) {
  const [form, setForm] = useState({
    departmentId: defaultDepartmentId ?? "",
    designationId: "",
    workLocationId: "",
    headcountRequested: "1",
    requisitionType: "NEW_POSITION",
    employmentType: "FULL_TIME",
    workMode: "ON_SITE",
    priority: "MEDIUM",
    minExperienceYears: "0",
    maxExperienceYears: "",
    budgetMinCtc: "",
    budgetMaxCtc: "",
    targetJoiningDate: "",
    justification: "",
  });

  const [lookups, setLookups] = useState({
    departments: [],
    designations: [],
    workLocations: [],
  });
  const [lookupsLoading, setLookupsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    fetchRequisitionLookups()
      .then((data) => {
        if (!cancelled && data) {
          setLookups({
            departments: Array.isArray(data.departments) ? data.departments : [],
            designations: Array.isArray(data.designations) ? data.designations : [],
            workLocations: Array.isArray(data.workLocations)
              ? data.workLocations
              : [],
          });
        }
      })
      .catch(() => {
        // Leave dropdowns empty; submission validation handles missing selections
      })
      .finally(() => {
        if (!cancelled) setLookupsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleChange = (e) => {
    setForm((f) => ({
      ...f,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const payload = {
      departmentId: isHrAdmin
        ? optionalNumber(form.departmentId)
        : undefined,

      designationId: Number(form.designationId),
      workLocationId: Number(form.workLocationId),
      headcountRequested: Number(form.headcountRequested),

      requisitionType: form.requisitionType,
      employmentType: form.employmentType,
      workMode: form.workMode,
      priority: form.priority,

      minExperienceYears: optionalNumber(
        form.minExperienceYears
      ),
      maxExperienceYears: optionalNumber(form.maxExperienceYears),

      budgetMinCtc: Number(form.budgetMinCtc),
      budgetMaxCtc: Number(form.budgetMaxCtc),

      targetJoiningDate: form.targetJoiningDate,
      justification: form.justification.trim(),
    };

    setSaving(true);

    try {
      const created = await createRequisition(payload);
      onCreated?.(created);
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to create requisition"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={modal.overlay}>
      <div className={modal.modal}>
        <div className={modal.header}>
          <div>
            <h2>Raise Manpower Requisition</h2>
            <p>Requisition goes to HR for approval.</p>
          </div>

          <button type="button" onClick={onClose}>
            ×
          </button>
        </div>

        {error && <p className={modal.error}>{error}</p>}

        <form onSubmit={handleSubmit}>
          <div className={modal.formGrid}>
            {isHrAdmin && (
              <label>
                Department *
                <select
                  name="departmentId"
                  required
                  value={form.departmentId}
                  onChange={handleChange}
                  disabled={lookupsLoading}
                >
                  <option value="">
                    {lookupsLoading ? "Loading departments..." : "Select Department"}
                  </option>
                  {lookups.departments.map((d) => (
                    <option key={d.id} value={String(d.id)}>
                      {d.name} ({d.deptCode})
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label>
              Designation *
              <select
                name="designationId"
                required
                value={form.designationId}
                onChange={handleChange}
                disabled={lookupsLoading}
              >
                <option value="">
                  {lookupsLoading ? "Loading designations..." : "Select Designation"}
                </option>
                {lookups.designations.map((d) => (
                  <option key={d.id} value={String(d.id)}>
                    {d.title} ({d.code})
                  </option>
                ))}
              </select>
            </label>

            <label>
              Work Location *
              <select
                name="workLocationId"
                required
                value={form.workLocationId}
                onChange={handleChange}
                disabled={lookupsLoading}
              >
                <option value="">
                  {lookupsLoading ? "Loading locations..." : "Select Work Location"}
                </option>
                {lookups.workLocations.map((w) => (
                  <option key={w.id} value={String(w.id)}>
                    {w.name} — {w.city}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Headcount *
              <input
                name="headcountRequested"
                type="number"
                min="1"
                step="1"
                required
                value={form.headcountRequested}
                onChange={handleChange}
              />
            </label>

            <label>
              Requisition Type *
              <select
                name="requisitionType"
                value={form.requisitionType}
                onChange={handleChange}
              >
                <option value="NEW_POSITION">New Position</option>
                <option value="REPLACEMENT">Replacement</option>
                <option value="FRESHER_INTAKE">Fresher Intake</option>
                <option value="INTERN_TO_FTE">Intern to FTE</option>
              </select>
            </label>

            <label>
              Employment Type *
              <select
                name="employmentType"
                value={form.employmentType}
                onChange={handleChange}
              >
                <option value="FULL_TIME">Full Time</option>
                <option value="INTERNSHIP">Internship</option>
                <option value="CONTRACT">Contract</option>
                <option value="INTERN_TO_FTE">Intern to FTE</option>
              </select>
            </label>

            <label>
              Work Mode
              <select
                name="workMode"
                value={form.workMode}
                onChange={handleChange}
              >
                <option value="ON_SITE">On Site</option>
                <option value="HYBRID">Hybrid</option>
                <option value="REMOTE">Remote</option>
              </select>
            </label>

            <label>
              Priority
              <select
                name="priority"
                value={form.priority}
                onChange={handleChange}
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </label>

            <label>
              Min Experience (Years)
              <input
                name="minExperienceYears"
                type="number"
                min="0"
                step="0.5"
                value={form.minExperienceYears}
                onChange={handleChange}
              />
            </label>

            <label>
              Max Experience (Years) *
              <input
                name="maxExperienceYears"
                type="number"
                min="0"
                step="0.5"
                required
                value={form.maxExperienceYears}
                onChange={handleChange}
              />
            </label>

            <label>
              Budget Min CTC *
              <input
                name="budgetMinCtc"
                type="number"
                min="0"
                required
                value={form.budgetMinCtc}
                onChange={handleChange}
              />
            </label>

            <label>
              Budget Max CTC *
              <input
                name="budgetMaxCtc"
                type="number"
                min="0"
                required
                value={form.budgetMaxCtc}
                onChange={handleChange}
              />
            </label>

            <label>
              Target Joining Date *
              <input
                name="targetJoiningDate"
                type="date"
                min={todayIso()}
                required
                value={form.targetJoiningDate}
                onChange={handleChange}
              />
            </label>
          </div>

          <label className={modal.fullWidth}>
            Justification * (min 10 characters)
            <textarea
              name="justification"
              rows="3"
              required
              minLength={10}
              value={form.justification}
              onChange={handleChange}
            />
          </label>

          <div className={modal.actions}>
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>

            <button
              type="submit"
              className={modal.submitButton}
              disabled={saving}
            >
              {saving ? "Submitting..." : "Submit Requisition"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateRequisition;
