import { useMemo, useState } from "react";
import {
  CircleAlert,
  Info,
  Pencil,
  Plus,
  Save,
  Trash2,
} from "lucide-react";

import {
  createId,
  formatWeightage,
  getTotalWeightage,
  roundWeightage,
  TARGET_WEIGHTAGE,
} from "../data/kraTemplates";
import {
  hasValidationErrors,
  validateTemplate,
} from "../utils/templateValidation";
import buttonStyles from "./Buttons.module.css";
import Modal from "./Modal";
import styles from "./TemplateFormModal.module.css";

const DEPARTMENT_SUGGESTIONS = [
  "Engineering",
  "Management",
  "Human Resources",
  "General",
  "Sales",
  "Marketing",
  "Finance",
  "Operations",
  "Customer Support",
];

function blankKra() {
  return {
    id: createId("kra"),
    title: "",
    description: "",
    weightage: "",
  };
}

function toFormValues(template) {
  if (!template) {
    return {
      name: "",
      department: "",
      description: "",
      kras: [blankKra()],
    };
  }

  return {
    name: template.name,
    department: template.department,
    description: template.description || "",
    kras:
      template.kras.length > 0
        ? template.kras.map((kra) => ({
            ...kra,
            weightage: String(kra.weightage),
          }))
        : [blankKra()],
  };
}

function TemplateFormModal({ template, templates, onClose, onSave }) {
  const isEdit = Boolean(template);
  const [values, setValues] = useState(() => toFormValues(template));
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const total = getTotalWeightage(values.kras);
  const isBalanced = total === TARGET_WEIGHTAGE && values.kras.length > 0;
  const difference = roundWeightage(TARGET_WEIGHTAGE - total);

  const errors = useMemo(
    () => validateTemplate(values, templates, template?.id),
    [values, templates, template],
  );

  const showError = submitted;
  const formHasErrors = hasValidationErrors(errors);

  const updateValue = (key, value) => {
    setValues((previous) => ({ ...previous, [key]: value }));
  };

  const updateKra = (kraId, key, value) => {
    setValues((previous) => ({
      ...previous,
      kras: previous.kras.map((kra) =>
        kra.id === kraId ? { ...kra, [key]: value } : kra,
      ),
    }));
  };

  const addKra = () => {
    setValues((previous) => ({
      ...previous,
      kras: [...previous.kras, blankKra()],
    }));
  };

  const removeKra = (kraId) => {
    setValues((previous) => ({
      ...previous,
      kras: previous.kras.filter((kra) => kra.id !== kraId),
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitted(true);
    setSaveError("");

    if (formHasErrors) return;

    setSaving(true);
    try {
      await onSave({
        name: values.name.trim(),
        department: values.department.trim(),
        description: values.description.trim(),
        kras: values.kras.map((kra) => ({
          itemCode: kra.itemCode,
          title: kra.title.trim(),
          description: kra.description.trim(),
          weightage: roundWeightage(kra.weightage),
        })),
      });
    } catch (err) {
      setSaveError(err?.message || "Unable to save template.");
    } finally {
      setSaving(false);
    }
  };

  const totalHint = isBalanced
    ? "Weightages add up to exactly 100%."
    : difference > 0
      ? `${difference}% still to allocate.`
      : `Allocated ${Math.abs(difference)}% too much.`;

  return (
    <Modal
      title={isEdit ? "Edit KRA Template" : "Create KRA Template"}
      subtitle="Define the KRA tasks and weightages. The total must equal exactly 100%."
      icon={isEdit ? Pencil : Plus}
      size="large"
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
            form="kra-template-form"
            className={`${buttonStyles.button} ${buttonStyles.primary}`}
            disabled={saving}
          >
            <Save size={15} />
            {saving ? "Saving..." : isEdit ? "Save Changes" : "Create Template"}
          </button>
        </>
      }
    >
      <form id="kra-template-form" onSubmit={handleSubmit} noValidate>
        {template?.predefined ? (
          <div className={styles.infoNote}>
            <Info size={16} />
            <span>
              This is a predefined template. You can edit its KRAs and
              weightages, but it cannot be deleted.
            </span>
          </div>
        ) : null}

        {saveError ? (
          <div className={styles.errorSummary} role="alert">
            <CircleAlert size={17} />
            <div>
              <strong>Unable to save template</strong>
              <p>{saveError}</p>
            </div>
          </div>
        ) : null}

        {showError && formHasErrors ? (
          <div className={styles.errorSummary} role="alert">
            <CircleAlert size={17} />
            <div>
              <strong>Please fix the highlighted fields.</strong>
              <p>
                Template name, department and each KRA need valid values, and
                the total weightage must be exactly 100%.
              </p>
            </div>
          </div>
        ) : null}

        <div className={styles.grid}>
          <div className={styles.field}>
            <label htmlFor="template-name">
              Template name <span className={styles.required}>*</span>
            </label>
            <input
              id="template-name"
              type="text"
              value={values.name}
              onChange={(event) => updateValue("name", event.target.value)}
              placeholder="e.g. Software Developer Template"
              maxLength={80}
              autoFocus
              aria-invalid={Boolean(showError && errors.name)}
            />
            {showError && errors.name ? (
              <span className={styles.errorText}>{errors.name}</span>
            ) : null}
          </div>

          <div className={styles.field}>
            <label htmlFor="template-department">
              Department <span className={styles.required}>*</span>
            </label>
            <input
              id="template-department"
              type="text"
              list="kra-department-options"
              value={values.department}
              onChange={(event) => updateValue("department", event.target.value)}
              placeholder="e.g. Engineering"
              maxLength={60}
              aria-invalid={Boolean(showError && errors.department)}
            />
            <datalist id="kra-department-options">
              {DEPARTMENT_SUGGESTIONS.map((department) => (
                <option key={department} value={department} />
              ))}
            </datalist>
            {showError && errors.department ? (
              <span className={styles.errorText}>{errors.department}</span>
            ) : null}
          </div>

          <div className={`${styles.field} ${styles.fullWidth}`}>
            <label htmlFor="template-description">
              Description <span className={styles.optional}>(optional)</span>
            </label>
            <textarea
              id="template-description"
              rows={2}
              value={values.description}
              onChange={(event) =>
                updateValue("description", event.target.value)
              }
              placeholder="Summarise when this template should be used."
              maxLength={300}
            />
          </div>
        </div>

        <div className={styles.kraSection}>
          <div className={styles.kraSectionHeader}>
            <div>
              <h3>KRA tasks</h3>
              <p>
                {values.kras.length} task{values.kras.length === 1 ? "" : "s"}{" "}
                in this template
              </p>
            </div>

            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.secondary} ${styles.addButton}`}
              onClick={addKra}
            >
              <Plus size={15} />
              Add KRA
            </button>
          </div>

          <div
            className={`${styles.totalPanel} ${
              isBalanced ? styles.totalPanelValid : styles.totalPanelInvalid
            }`}
          >
            <div className={styles.totalTop}>
              <div className={styles.totalValue}>
                <span>Total weightage</span>
                <strong>
                  {formatWeightage(total)}
                  <small> / 100%</small>
                </strong>
              </div>

              <span
                className={`${styles.totalStatus} ${
                  isBalanced ? styles.statusValid : styles.statusInvalid
                }`}
              >
                {isBalanced ? "Balanced" : totalHint}
              </span>
            </div>

            <div className={styles.totalTrack} aria-hidden="true">
              <span
                className={isBalanced ? styles.totalFill : styles.totalFillWarn}
                style={{ width: `${Math.min(Math.max(total, 0), 100)}%` }}
              />
            </div>

            {showError && errors.total ? (
              <p className={styles.totalError}>{errors.total}</p>
            ) : null}
          </div>

          <div className={styles.kraList}>
            {values.kras.map((kra, index) => {
              const kraErrors = errors.kras[kra.id] || {};
              const titleError = showError ? kraErrors.title : "";
              const weightageError = showError ? kraErrors.weightage : "";

              return (
                <div className={styles.kraRow} key={kra.id}>
                  <div className={styles.kraIndex}>{index + 1}</div>

                  <div className={styles.kraFields}>
                    <div className={styles.kraTopRow}>
                      <div className={`${styles.field} ${styles.kraTitleField}`}>
                        <label htmlFor={`kra-title-${kra.id}`}>
                          KRA / Task <span className={styles.required}>*</span>
                        </label>
                        <input
                          id={`kra-title-${kra.id}`}
                          type="text"
                          value={kra.title}
                          onChange={(event) =>
                            updateKra(kra.id, "title", event.target.value)
                          }
                          placeholder="e.g. Feature Development"
                          maxLength={100}
                          aria-invalid={Boolean(titleError)}
                        />
                        {titleError ? (
                          <span className={styles.errorText}>{titleError}</span>
                        ) : null}
                      </div>

                      <div className={`${styles.field} ${styles.weightField}`}>
                        <label htmlFor={`kra-weight-${kra.id}`}>
                          Weightage %
                        </label>
                        <input
                          id={`kra-weight-${kra.id}`}
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          inputMode="decimal"
                          value={kra.weightage}
                          onChange={(event) =>
                            updateKra(kra.id, "weightage", event.target.value)
                          }
                          placeholder="0"
                          aria-invalid={Boolean(weightageError)}
                        />
                        {weightageError ? (
                          <span className={styles.errorText}>
                            {weightageError}
                          </span>
                        ) : null}
                      </div>

                      <button
                        type="button"
                        className={`${buttonStyles.button} ${buttonStyles.danger} ${buttonStyles.iconOnly} ${styles.removeButton}`}
                        onClick={() => removeKra(kra.id)}
                        disabled={values.kras.length === 1}
                        title={
                          values.kras.length === 1
                            ? "A template needs at least one KRA"
                            : "Delete this KRA"
                        }
                        aria-label={`Delete KRA ${index + 1}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>

                    <div className={styles.field}>
                      <label htmlFor={`kra-description-${kra.id}`}>
                        Description
                      </label>
                      <input
                        id={`kra-description-${kra.id}`}
                        type="text"
                        value={kra.description}
                        onChange={(event) =>
                          updateKra(kra.id, "description", event.target.value)
                        }
                        placeholder="What does good performance look like for this KRA?"
                        maxLength={240}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </form>
    </Modal>
  );
}

export default TemplateFormModal;
