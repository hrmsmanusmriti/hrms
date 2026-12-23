import { useMemo, useState } from "react";
import { CircleAlert, Info, ListChecks, Pencil, Plus, Save } from "lucide-react";

import { isWeightageValid, roundWeightage } from "../data/kraTemplates";
import buttonStyles from "./Buttons.module.css";
import Modal from "./Modal";
import styles from "./KraItemFormModal.module.css";

function toInitialValues(kraItem) {
  if (!kraItem) {
    return {
      title: "",
      role: "",
      kpiMetric: "",
      defaultWeightage: "",
      status: "ACTIVE",
      description: "",
    };
  }

  return {
    title: kraItem.title || "",
    role: kraItem.role || kraItem.designationTitle || kraItem.department || "",
    kpiMetric: kraItem.kpiMetric || "",
    defaultWeightage:
      kraItem.defaultWeightage !== null &&
      kraItem.defaultWeightage !== undefined
        ? String(kraItem.defaultWeightage)
        : "",
    status: kraItem.status || "ACTIVE",
    description: kraItem.description || "",
  };
}

function KraItemFormModal({
  kraItem,
  kraItems = [],
  designations = [],
  onClose,
  onSave,
}) {
  const isEdit = Boolean(kraItem);
  const [values, setValues] = useState(() => toInitialValues(kraItem));
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const roleOptions = useMemo(() => {
    const names = new Set(["All Roles"]);
    designations.forEach((d) => {
      const title = String(d?.title || "").trim();
      if (title) names.add(title);
    });
    kraItems.forEach((item) => {
      const role = String(item?.role || item?.department || "").trim();
      if (role) names.add(role);
    });
    if (kraItem?.role) names.add(String(kraItem.role).trim());

    const sortedSpecific = [...names]
      .filter((r) => r !== "All Roles")
      .sort((a, b) => a.localeCompare(b));
    return ["All Roles", ...sortedSpecific];
  }, [designations, kraItems, kraItem]);

  const errors = useMemo(() => {
    const next = {
      title: "",
      role: "",
      kpiMetric: "",
      defaultWeightage: "",
    };
    const title = values.title.trim();

    if (!title) {
      next.title = "KRA item title is required.";
    } else if (title.length > 100) {
      next.title = "Title must be 100 characters or fewer.";
    } else if (
      kraItems.some(
        (existing) =>
          existing.id !== kraItem?.id &&
          existing.title.trim().toLowerCase() === title.toLowerCase(),
      )
    ) {
      next.title = "Another KRA item already uses this title.";
    }

    const role = values.role.trim();
    if (!role) {
      next.role = "Please select a role.";
    } else if (role.length > 120) {
      next.role = "Role must be 120 characters or fewer.";
    }

    const kpi = values.kpiMetric.trim();
    if (!kpi) {
      next.kpiMetric = "KPI / Metric is required.";
    } else if (kpi.length > 150) {
      next.kpiMetric = "KPI / Metric must be 150 characters or fewer.";
    }

    const rawWeight = String(values.defaultWeightage).trim();
    if (rawWeight === "") {
      next.defaultWeightage = "Suggested weightage is required.";
    } else if (!isWeightageValid(rawWeight)) {
      next.defaultWeightage = "Use a value above 0 and up to 100.";
    }

    return next;
  }, [values, kraItems, kraItem]);

  const hasErrors = Boolean(
    errors.title ||
      errors.role ||
      errors.kpiMetric ||
      errors.defaultWeightage,
  );
  const showError = submitted;

  const updateValue = (key, value) => {
    setValues((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitted(true);
    setSaveError("");

    if (hasErrors) return;

    const selectedRole = values.role.trim();
    const matchedDesignation = designations.find(
      (d) => d.title.trim().toLowerCase() === selectedRole.toLowerCase(),
    );

    setSaving(true);
    try {
      await onSave({
        title: values.title.trim(),
        role: selectedRole,
        designationId: matchedDesignation ? Number(matchedDesignation.id) : null,
        kpiMetric: values.kpiMetric.trim(),
        defaultWeightage: roundWeightage(values.defaultWeightage),
        status: values.status || "ACTIVE",
        description: values.description.trim(),
      });
    } catch (err) {
      setSaveError(err?.message || "Unable to save KRA item.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={isEdit ? "Edit KRA Item" : "Create KRA Item"}
      subtitle="Define a reusable role-based KRA item to select when building KRA templates."
      icon={isEdit ? Pencil : Plus}
      size="medium"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className={`${buttonStyles.button} ${buttonStyles.secondary}`}
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>

          <button
            type="submit"
            form="kra-item-form"
            className={`${buttonStyles.button} ${buttonStyles.primary}`}
            disabled={saving}
          >
            <Save size={15} />
            {saving ? "Saving..." : isEdit ? "Save Changes" : "Create KRA Item"}
          </button>
        </>
      }
    >
      <form id="kra-item-form" onSubmit={handleSubmit} noValidate>
        <div className={styles.infoNote}>
          <Info size={16} />
          <span>
            {isEdit
              ? `Editing this KRA item updates its title, KPI metric, and description across any linked templates${kraItem.usageCount > 0 ? ` (${kraItem.usageCount} linked)` : ""}.`
              : "Created KRA items appear in the KRA selector when creating or editing role templates."}
          </span>
        </div>

        {saveError ? (
          <div className={styles.errorSummary} role="alert">
            <CircleAlert size={17} />
            <div>
              <strong>Unable to save KRA item</strong>
              <p>{saveError}</p>
            </div>
          </div>
        ) : null}

        <div className={styles.grid}>
          <div className={`${styles.field} ${styles.fullWidth}`}>
            <label htmlFor="kra-item-title">
              KRA Item Title <span className={styles.required}>*</span>
            </label>
            <input
              id="kra-item-title"
              type="text"
              value={values.title}
              onChange={(e) => updateValue("title", e.target.value)}
              placeholder="e.g. API Performance & Uptime"
              maxLength={100}
              autoFocus
              aria-invalid={Boolean(showError && errors.title)}
            />
            {showError && errors.title ? (
              <span className={styles.errorText}>{errors.title}</span>
            ) : null}
          </div>

          <div className={styles.field}>
            <label htmlFor="kra-item-role">
              Role <span className={styles.required}>*</span>
            </label>
            <select
              id="kra-item-role"
              value={values.role}
              onChange={(e) => updateValue("role", e.target.value)}
              aria-invalid={Boolean(showError && errors.role)}
            >
              <option value="">Select role...</option>
              {roleOptions.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
            {showError && errors.role ? (
              <span className={styles.errorText}>{errors.role}</span>
            ) : null}
          </div>

          <div className={styles.field}>
            <label htmlFor="kra-item-default-weight">
              Suggested Weightage % <span className={styles.required}>*</span>
            </label>
            <input
              id="kra-item-default-weight"
              type="number"
              min="1"
              max="100"
              step="0.01"
              inputMode="decimal"
              value={values.defaultWeightage}
              onChange={(e) => updateValue("defaultWeightage", e.target.value)}
              placeholder="e.g. 25"
              aria-invalid={Boolean(showError && errors.defaultWeightage)}
            />
            {showError && errors.defaultWeightage ? (
              <span className={styles.errorText}>{errors.defaultWeightage}</span>
            ) : null}
          </div>

          <div className={styles.field}>
            <label htmlFor="kra-item-kpi">
              KPI / Metric <span className={styles.required}>*</span>
            </label>
            <input
              id="kra-item-kpi"
              type="text"
              value={values.kpiMetric}
              onChange={(e) => updateValue("kpiMetric", e.target.value)}
              placeholder="e.g. 99.9% uptime, <200ms latency"
              maxLength={150}
              aria-invalid={Boolean(showError && errors.kpiMetric)}
            />
            {showError && errors.kpiMetric ? (
              <span className={styles.errorText}>{errors.kpiMetric}</span>
            ) : null}
          </div>

          <div className={styles.field}>
            <label htmlFor="kra-item-status">Status</label>
            <select
              id="kra-item-status"
              value={values.status}
              onChange={(e) => updateValue("status", e.target.value)}
            >
              <option value="ACTIVE">Active (Selectable)</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </div>

          <div className={`${styles.field} ${styles.fullWidth}`}>
            <label htmlFor="kra-item-description">
              Description <span className={styles.optional}>(optional)</span>
            </label>
            <textarea
              id="kra-item-description"
              rows={3}
              value={values.description}
              onChange={(e) => updateValue("description", e.target.value)}
              placeholder="Explain what success looks like for this KRA item..."
              maxLength={240}
            />
          </div>
        </div>

        <div className={styles.tipFooter}>
          <ListChecks size={14} />
          <span>
            You can adjust individual weightages later when selecting this item
            into a KRA template.
          </span>
        </div>
      </form>
    </Modal>
  );
}

export default KraItemFormModal;
