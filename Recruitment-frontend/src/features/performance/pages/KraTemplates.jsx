import { useEffect, useMemo, useState } from "react";
import {
  CircleCheckBig,
  ClipboardList,
  Layers,
  ListChecks,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";

import {
  createId,
  getDepartments,
  getTotalWeightage,
  loadTemplates,
  saveTemplates,
  TARGET_WEIGHTAGE,
} from "../data/kraTemplates";
import buttonStyles from "../components/Buttons.module.css";
import ConfirmDialog from "../components/ConfirmDialog";
import PerformanceHeader from "../components/PerformanceHeader";
import TemplateCard from "../components/TemplateCard";
import TemplateDetailsModal from "../components/TemplateDetailsModal";
import TemplateFormModal from "../components/TemplateFormModal";
import styles from "./KraTemplates.module.css";

function KraTemplates() {
  const [templates, setTemplates] = useState(() => loadTemplates());
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("all");
  const [detailId, setDetailId] = useState(null);
  const [formState, setFormState] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [notice, setNotice] = useState("");

  // Persist every template change locally so it survives a page refresh.
  useEffect(() => {
    saveTemplates(templates);
  }, [templates]);

  useEffect(() => {
    if (!notice) return undefined;

    const timeout = setTimeout(() => setNotice(""), 4500);
    return () => clearTimeout(timeout);
  }, [notice]);

  const departments = useMemo(() => getDepartments(templates), [templates]);

  const filteredTemplates = useMemo(() => {
    const query = search.trim().toLowerCase();

    return templates.filter((template) => {
      const matchesDepartment =
        department === "all" || template.department === department;

      if (!matchesDepartment) return false;
      if (!query) return true;

      return [
        template.name,
        template.department,
        template.description,
        ...template.kras.map((kra) => kra.title),
      ].some((value) => String(value || "").toLowerCase().includes(query));
    });
  }, [templates, search, department]);

  const stats = useMemo(() => {
    const totalKras = templates.reduce(
      (sum, template) => sum + template.kras.length,
      0,
    );
    const predefined = templates.filter((template) => template.predefined).length;
    const balanced = templates.filter(
      (template) =>
        template.kras.length > 0 &&
        getTotalWeightage(template.kras) === TARGET_WEIGHTAGE,
    ).length;

    return {
      total: templates.length,
      predefined,
      custom: templates.length - predefined,
      totalKras,
      balanced,
    };
  }, [templates]);

  const detailTemplate = templates.find(
    (template) => template.id === detailId,
  );

  const hasFilters = Boolean(search.trim()) || department !== "all";

  const clearFilters = () => {
    setSearch("");
    setDepartment("all");
  };

  const openCreateForm = () => {
    setNotice("");
    setFormState({ mode: "create" });
  };

  const openEditForm = (template) => {
    setNotice("");
    setDetailId(null);
    setFormState({ mode: "edit", template });
  };

  const handleSaveTemplate = (values) => {
    if (formState?.mode === "edit" && formState.template) {
      const updatedAt = new Date().toISOString().slice(0, 10);

      setTemplates((previous) =>
        previous.map((template) =>
          template.id === formState.template.id
            ? { ...template, ...values, updatedAt }
            : template,
        ),
      );
      setNotice(`Template "${values.name}" updated successfully.`);
    } else {
      const now = new Date().toISOString().slice(0, 10);
      const newTemplate = {
        id: createId("tpl"),
        ...values,
        predefined: false,
        createdAt: now,
        updatedAt: now,
      };

      setTemplates((previous) => [newTemplate, ...previous]);
      setNotice(`Template "${values.name}" created successfully.`);
    }

    setFormState(null);
  };

  const handleDeleteTemplate = () => {
    if (!deleteTarget || deleteTarget.predefined) return;

    setTemplates((previous) =>
      previous.filter((template) => template.id !== deleteTarget.id),
    );
    setNotice(`Template "${deleteTarget.name}" deleted.`);

    if (detailId === deleteTarget.id) setDetailId(null);
    setDeleteTarget(null);
  };

  return (
    <main className={styles.page}>
      <PerformanceHeader
        icon={ClipboardList}
        title="KRA Templates"
        description="Create and manage reusable Key Result Area templates."
        actions={
          <button
            type="button"
            className={`${buttonStyles.button} ${buttonStyles.primary}`}
            onClick={openCreateForm}
          >
            <Plus size={16} />
            Add Template
          </button>
        }
      />

      {notice ? (
        <div className={styles.notice} role="status">
          <CircleCheckBig size={17} />
          <span>{notice}</span>
          <button
            type="button"
            className={styles.noticeClose}
            onClick={() => setNotice("")}
            aria-label="Dismiss notification"
          >
            <X size={15} />
          </button>
        </div>
      ) : null}

      <section className={styles.statsGrid}>
        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.statIconBlue}`}>
            <Layers size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Total templates</span>
            <strong>{stats.total}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.statIconPurple}`}>
            <ClipboardList size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Predefined</span>
            <strong>{stats.predefined}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.statIconGreen}`}>
            <Sparkles size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Custom templates</span>
            <strong>{stats.custom}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.statIconAmber}`}>
            <ListChecks size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>KRA tasks</span>
            <strong>{stats.totalKras}</strong>
          </div>
        </article>
      </section>

      <section className={styles.toolbar} aria-label="Template filters">
        <div className={styles.searchBox}>
          <Search size={16} />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search templates, departments or KRAs..."
            aria-label="Search templates"
          />
        </div>

        <select
          className={styles.filterSelect}
          value={department}
          onChange={(event) => setDepartment(event.target.value)}
          aria-label="Filter by department"
        >
          <option value="all">All departments</option>
          {departments.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>

        <span className={styles.resultCount}>
          Showing {filteredTemplates.length} of {templates.length} templates
        </span>
      </section>

      {filteredTemplates.length > 0 ? (
        <section className={styles.cardGrid}>
          {filteredTemplates.map((template) => (
            <TemplateCard
              key={template.id}
              template={template}
              onView={(item) => setDetailId(item.id)}
              onEdit={openEditForm}
              onDelete={setDeleteTarget}
            />
          ))}
        </section>
      ) : (
        <section className={styles.emptyState}>
          <span className={styles.emptyIcon}>
            <Search size={24} />
          </span>

          <h2>No templates found</h2>
          <p>
            {hasFilters
              ? "No template matches your search or department filter. Try a different keyword."
              : "Create your first KRA template to start defining performance expectations."}
          </p>

          {hasFilters ? (
            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.secondary}`}
              onClick={clearFilters}
            >
              Clear filters
            </button>
          ) : (
            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.primary}`}
              onClick={openCreateForm}
            >
              <Plus size={16} />
              Add Template
            </button>
          )}
        </section>
      )}

      <p className={styles.footnote}>
        {stats.balanced} of {stats.total} templates are balanced at exactly 100%
        weightage. Changes are saved locally in this browser.
      </p>

      {detailTemplate ? (
        <TemplateDetailsModal
          template={detailTemplate}
          onClose={() => setDetailId(null)}
          onEdit={openEditForm}
        />
      ) : null}

      {formState ? (
        <TemplateFormModal
          template={formState.mode === "edit" ? formState.template : null}
          templates={templates}
          onClose={() => setFormState(null)}
          onSave={handleSaveTemplate}
        />
      ) : null}

      {deleteTarget ? (
        <ConfirmDialog
          title="Delete template"
          message={`Delete "${deleteTarget.name}"? This removes the template and its ${
            deleteTarget.kras.length
          } KRA task${
            deleteTarget.kras.length === 1 ? "" : "s"
          }. This action cannot be undone.`}
          confirmLabel="Delete Template"
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleDeleteTemplate}
        />
      ) : null}
    </main>
  );
}

export default KraTemplates;
