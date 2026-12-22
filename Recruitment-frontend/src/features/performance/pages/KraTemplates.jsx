import { useEffect, useMemo, useState } from "react";
import {
  CircleAlert,
  CircleCheckBig,
  ClipboardList,
  Layers,
  ListChecks,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";

import { getTotalWeightage, TARGET_WEIGHTAGE } from "../data/kraTemplates";
import {
  createKraTemplate,
  deleteKraTemplate,
  fetchKraRoles,
  fetchKraTemplates,
  getApiErrorMessage,
  updateKraTemplate,
} from "../services/performanceApi";
import buttonStyles from "../components/Buttons.module.css";
import ConfirmDialog from "../components/ConfirmDialog";
import PerformanceHeader from "../components/PerformanceHeader";
import TemplateCard from "../components/TemplateCard";
import TemplateDetailsModal from "../components/TemplateDetailsModal";
import TemplateFormModal from "../components/TemplateFormModal";
import styles from "./KraTemplates.module.css";

function KraTemplates() {
  const [templates, setTemplates] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [roleCode, setRoleCode] = useState("all");
  const [detailId, setDetailId] = useState(null);
  const [formState, setFormState] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;

    Promise.all([fetchKraTemplates(), fetchKraRoles()])
      .then(([templateData, roleData]) => {
        if (!cancelled) {
          setTemplates(templateData);
          setRoles(roleData);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getApiErrorMessage(err, "Unable to load KRA templates."));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!notice) return undefined;

    const timeout = setTimeout(() => setNotice(""), 4500);
    return () => clearTimeout(timeout);
  }, [notice]);

  const filteredTemplates = useMemo(() => {
    const query = search.trim().toLowerCase();

    return templates.filter((template) => {
      const matchesRole =
        roleCode === "all" || template.roleCode === roleCode;

      if (!matchesRole) return false;
      if (!query) return true;

      return [
        template.name,
        template.roleCode,
        template.roleLabel,
        template.description,
        ...template.kras.map((kra) => kra.title),
      ].some((value) => String(value || "").toLowerCase().includes(query));
    });
  }, [templates, search, roleCode]);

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

  const hasFilters = Boolean(search.trim()) || roleCode !== "all";

  const clearFilters = () => {
    setSearch("");
    setRoleCode("all");
  };

  const openCreateForm = () => {
    setNotice("");
    setError("");
    setFormState({ mode: "create" });
  };

  const openEditForm = (template) => {
    setNotice("");
    setError("");
    setDetailId(null);
    setFormState({ mode: "edit", template });
  };

  const handleSaveTemplate = async (values) => {
    try {
      if (formState?.mode === "edit" && formState.template) {
        const updated = await updateKraTemplate(formState.template.id, values);
        setTemplates((previous) =>
          previous.map((template) =>
            template.id === formState.template.id ? updated : template,
          ),
        );
        setNotice(`Template "${updated.name}" updated successfully.`);
      } else {
        const created = await createKraTemplate(values);
        setTemplates((previous) => [created, ...previous]);
        setNotice(`Template "${created.name}" created successfully.`);
      }

      setFormState(null);
      setError("");
    } catch (err) {
      throw new Error(getApiErrorMessage(err, "Unable to save template."), {
        cause: err,
      });
    }
  };

  const handleDeleteTemplate = async () => {
    if (!deleteTarget || deleteTarget.predefined) return;

    try {
      await deleteKraTemplate(deleteTarget.id);
      setTemplates((previous) =>
        previous.filter((template) => template.id !== deleteTarget.id),
      );
      setNotice(`Template "${deleteTarget.name}" deleted.`);
      setError("");
      if (detailId === deleteTarget.id) setDetailId(null);
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to delete template."));
    } finally {
      setDeleteTarget(null);
    }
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
            {/* add template button */}
            <Plus size={16} />
            Add Template
          </button>
        }
      />

      {error ? (
        <div className={styles.errorNotice} role="alert">
          <CircleAlert size={17} />
          <span>{error}</span>
          <button
            type="button"
            className={styles.noticeClose}
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            <X size={15} />
          </button>
        </div>
      ) : null}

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
      {/* kra templates dashboard */}
      <section className={styles.statsGrid}>
        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.statIconBlue}`}>
            <Layers size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Total templates</span>
            <strong>{loading ? "—" : stats.total}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.statIconPurple}`}>
            <ClipboardList size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Predefined</span>
            <strong>{loading ? "—" : stats.predefined}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.statIconGreen}`}>
            <Sparkles size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Custom templates</span>
            <strong>{loading ? "—" : stats.custom}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.statIconAmber}`}>
            <ListChecks size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>KRA tasks</span>
            <strong>{loading ? "—" : stats.totalKras}</strong>
          </div>
        </article>
      </section>

      {/* Filter */}

      <section className={styles.toolbar} aria-label="Template filters">
        <div className={styles.searchBox}>
          <Search size={16} />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search templates, roles or KRAs..."
            aria-label="Search templates"
          />
        </div>

        <select
          className={styles.filterSelect}
          value={roleCode}
          onChange={(event) => setRoleCode(event.target.value)}
          aria-label="Filter by role"
        >
          <option value="all">All roles</option>
          {roles.map((role) => (
            <option key={role.roleCode} value={role.roleCode}>
              {role.roleLabel}
            </option>
          ))}
        </select>

        <span className={styles.resultCount}>
          Showing {filteredTemplates.length} of {templates.length} templates
        </span>
      </section>

{/* template cards */}

      {loading ? (
        <section className={styles.emptyState}>
          <h2>Loading templates...</h2>
          <p>Fetching KRA templates from the server.</p>
        </section>
      ) : filteredTemplates.length > 0 ? (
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
              ? "No template matches your search or role filter. Try a different keyword."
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
        weightage. Changes are saved to the PostgreSQL database.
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
          roles={roles}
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
