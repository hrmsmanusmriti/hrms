import { useMemo, useState } from "react";
import {
  Check,
  CircleAlert,
  Info,
  Pencil,
  Plus,
  Save,
  Search,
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

function toFormValues(template, kraItems = []) {
  if (!template) {
    return {
      name: "",
      role: "",
      status: "ACTIVE",
      description: "",
      kras: [],
    };
  }

  return {
    name: template.name,
    role: template.role || template.designationTitle || template.department || "",
    status: template.status || "ACTIVE",
    description: template.description || "",
    kras: template.kras.map((kra) => {
      const matchedLib =
        kraItems.find((item) => item.id === kra.kraItemId) ||
        kraItems.find(
          (item) =>
            item.title.trim().toLowerCase() ===
            String(kra.title || "").trim().toLowerCase(),
        );

      return {
        id: kra.id || createId("kra"),
        kraItemId: kra.kraItemId || matchedLib?.id || null,
        itemCode: kra.itemCode || matchedLib?.itemCode || "",
        title: kra.title,
        description: kra.description || "",
        kpiMetric: kra.kpiMetric || "",
        role: matchedLib?.role || matchedLib?.department || "",
        weightage: String(kra.weightage),
      };
    }),
  };
}

function TemplateFormModal({
  template,
  templates,
  kraItems = [],
  designations = [],
  onGoToKraItems,
  onClose,
  onSave,
}) {
  const isEdit = Boolean(template);
  const [values, setValues] = useState(() => toFormValues(template, kraItems));
  const [itemSearch, setItemSearch] = useState("");
  const [itemRoleFilter, setItemRoleFilter] = useState("all");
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

  const activeLibraryItems = useMemo(
    () => kraItems.filter((item) => item.status !== "ARCHIVED"),
    [kraItems],
  );

  const roleOptions = useMemo(() => {
    const names = new Set(["All Roles"]);
    designations.forEach((d) => {
      const title = String(d?.title || "").trim();
      if (title) names.add(title);
    });
    templates.forEach((t) => {
      const role = String(t?.role || t?.designationTitle || t?.department || "").trim();
      if (role) names.add(role);
    });
    if (template?.role) names.add(String(template.role).trim());

    const sortedSpecific = [...names]
      .filter((r) => r !== "All Roles")
      .sort((a, b) => a.localeCompare(b));
    return ["All Roles", ...sortedSpecific];
  }, [designations, templates, template]);

  const libraryRoles = useMemo(() => {
    const roles = new Set(
      activeLibraryItems
        .map((i) => i.role || i.designationTitle || i.department)
        .filter(Boolean),
    );
    return [...roles].sort((a, b) => a.localeCompare(b));
  }, [activeLibraryItems]);

  const filteredLibraryItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    return activeLibraryItems.filter((item) => {
      const itemRole = item.role || item.designationTitle || item.department;
      if (itemRoleFilter !== "all" && itemRole !== itemRoleFilter) {
        return false;
      }
      if (!q) return true;
      return [item.title, itemRole, item.kpiMetric, item.description]
        .some((v) => String(v || "").toLowerCase().includes(q));
    });
  }, [activeLibraryItems, itemSearch, itemRoleFilter]);

  const selectedLibraryIds = useMemo(
    () => new Set(values.kras.map((k) => k.kraItemId).filter(Boolean)),
    [values.kras],
  );

  const showError = submitted;
  const formHasErrors = hasValidationErrors(errors);

  const updateValue = (key, value) => {
    setValues((previous) => ({ ...previous, [key]: value }));
  };

  const updateKraWeight = (kraId, weightage) => {
    setValues((previous) => ({
      ...previous,
      kras: previous.kras.map((kra) =>
        kra.id === kraId ? { ...kra, weightage } : kra,
      ),
    }));
  };

  const toggleLibraryItem = (libItem) => {
    setValues((previous) => {
      const exists = previous.kras.some(
        (k) =>
          k.kraItemId === libItem.id ||
          k.title.trim().toLowerCase() === libItem.title.trim().toLowerCase(),
      );

      if (exists) {
        return {
          ...previous,
          kras: previous.kras.filter(
            (k) =>
              k.kraItemId !== libItem.id &&
              k.title.trim().toLowerCase() !== libItem.title.trim().toLowerCase(),
          ),
        };
      }

      return {
        ...previous,
        kras: [
          ...previous.kras,
          {
            id: `lib_${libItem.id}`,
            kraItemId: libItem.id,
            itemCode: libItem.itemCode,
            title: libItem.title,
            description: libItem.description || "",
            kpiMetric: libItem.kpiMetric || "",
            role: libItem.role || libItem.department || "",
            weightage:
              libItem.defaultWeightage !== null &&
              libItem.defaultWeightage !== undefined
                ? String(libItem.defaultWeightage)
                : "",
          },
        ],
      };
    });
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

    const selectedRole = values.role.trim();
    const matchedDesignation = designations.find(
      (d) => d.title.trim().toLowerCase() === selectedRole.toLowerCase(),
    );

    setSaving(true);
    try {
      await onSave({
        name: values.name.trim(),
        role: selectedRole,
        designationId: matchedDesignation ? Number(matchedDesignation.id) : null,
        status: values.status || "ACTIVE",
        description: values.description.trim(),
        kras: values.kras.map((kra) =>
          kra.kraItemId
            ? {
                kraItemId: kra.kraItemId,
                weightage: roundWeightage(kra.weightage),
              }
            : {
                itemCode: kra.itemCode,
                title: kra.title.trim(),
                description: (kra.description || "").trim(),
                kpiMetric: (kra.kpiMetric || "").trim(),
                weightage: roundWeightage(kra.weightage),
              },
        ),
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
      subtitle="Select created KRA items and allocate template weightages totaling 100%."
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
              This is a predefined template. You can adjust selected KRA items
              and weightages, but it cannot be deleted.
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
                Template name and role are required, at least one KRA item must
                be selected, and weightages must add up to 100%.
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
            <label htmlFor="template-role">
              Role <span className={styles.required}>*</span>
            </label>
            <select
              id="template-role"
              value={values.role}
              onChange={(event) => updateValue("role", event.target.value)}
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
            <label htmlFor="template-status">Status</label>
            <select
              id="template-status"
              value={values.status}
              onChange={(event) => updateValue("status", event.target.value)}
            >
              <option value="ACTIVE">Active (Ready for use)</option>
              <option value="ARCHIVED">Archived</option>
            </select>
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
              <h3>Select KRA items from library</h3>
              <p>
                {values.kras.length} KRA item
                {values.kras.length === 1 ? "" : "s"} selected
              </p>
            </div>

            {onGoToKraItems ? (
              <button
                type="button"
                className={`${buttonStyles.button} ${buttonStyles.secondary} ${styles.addButton}`}
                onClick={onGoToKraItems}
              >
                <Plus size={15} />
                Create KRA Item
              </button>
            ) : null}
          </div>

          <div className={styles.libraryPickerCard}>
            <div className={styles.libraryToolbar}>
              <div className={styles.librarySearch}>
                <Search size={14} />
                <input
                  type="search"
                  value={itemSearch}
                  onChange={(e) => setItemSearch(e.target.value)}
                  placeholder="Search created KRA items by title or KPI..."
                  aria-label="Search created KRA items"
                />
              </div>

              <select
                className={styles.libraryFilterSelect}
                value={itemRoleFilter}
                onChange={(e) => setItemRoleFilter(e.target.value)}
                aria-label="Filter KRA items by role"
              >
                <option value="all">All roles</option>
                {libraryRoles.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </div>

            {filteredLibraryItems.length === 0 ? (
              <div className={styles.libraryEmpty}>
                {activeLibraryItems.length === 0
                  ? "No KRA items created yet. Create KRA items in the KRA Items Library first."
                  : "No KRA items match your filter."}
              </div>
            ) : (
              <div className={styles.libraryList}>
                {filteredLibraryItems.map((item) => {
                  const isSelected =
                    selectedLibraryIds.has(item.id) ||
                    values.kras.some(
                      (k) =>
                        k.title.trim().toLowerCase() ===
                        item.title.trim().toLowerCase(),
                    );
                  return (
                    <label
                      key={item.id}
                      className={`${styles.libraryOption} ${
                        isSelected ? styles.libraryOptionSelected : ""
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleLibraryItem(item)}
                      />
                      <div className={styles.libraryOptionBody}>
                        <div className={styles.libraryOptionTop}>
                          <strong>{item.title}</strong>
                          <span className={styles.deptTag}>
                            {item.role || item.department}
                          </span>
                          {item.defaultWeightage ? (
                            <span className={styles.weightTag}>
                              Default {formatWeightage(item.defaultWeightage)}
                            </span>
                          ) : null}
                        </div>
                        {item.kpiMetric ? (
                          <span className={styles.libraryMeta}>
                            KPI: {item.kpiMetric}
                          </span>
                        ) : null}
                      </div>
                      {isSelected ? (
                        <Check size={15} className={styles.selectedTick} />
                      ) : null}
                    </label>
                  );
                })}
              </div>
            )}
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

          {values.kras.length === 0 ? (
            <div className={styles.selectedEmpty}>
              Select one or more KRA items from the library above and set their
              weightages to total 100%.
            </div>
          ) : (
            <div className={styles.kraList}>
              {values.kras.map((kra, index) => {
                const kraErrors = errors.kras[kra.id] || {};
                const weightageError = showError ? kraErrors.weightage : "";

                return (
                  <div className={styles.kraRow} key={kra.id}>
                    <div className={styles.kraIndex}>{index + 1}</div>

                    <div className={styles.selectedInfo}>
                      <strong className={styles.selectedTitle}>
                        {kra.title}
                      </strong>
                      {kra.kpiMetric ? (
                        <p className={styles.selectedMeta}>
                          <strong>KPI:</strong> {kra.kpiMetric}
                        </p>
                      ) : null}
                      {kra.description ? (
                        <p className={styles.selectedMeta}>{kra.description}</p>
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
                          updateKraWeight(kra.id, event.target.value)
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
                      title="Remove from template"
                      aria-label={`Remove ${kra.title}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
}

export default TemplateFormModal;
