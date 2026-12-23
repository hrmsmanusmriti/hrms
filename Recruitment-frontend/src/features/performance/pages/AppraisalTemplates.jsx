import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import {
  CircleAlert,
  CircleCheckBig,
  FileSpreadsheet,
  Layers,
  ListChecks,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";

import {
  createAppraisalTemplate,
  deleteAppraisalTemplate,
  fetchAppraisalTemplates,
  fetchRatingScales,
  getApiErrorMessage,
  updateAppraisalTemplate,
} from "../services/performanceApi";
import AppraisalTemplateCard from "../components/AppraisalTemplateCard";
import AppraisalTemplateDetailsModal from "../components/AppraisalTemplateDetailsModal";
import AppraisalTemplateFormModal from "../components/AppraisalTemplateFormModal";
import buttonStyles from "../components/Buttons.module.css";
import ConfirmDialog from "../components/ConfirmDialog";
import PerformanceHeader from "../components/PerformanceHeader";
import { canManageAppraisalTemplates } from "../utils/performancePermissions";
import styles from "./AppraisalTemplates.module.css";

function AppraisalTemplates() {
  const currentUser = useSelector((state) => state.auth.user);
  const canManage = canManageAppraisalTemplates(currentUser);
  const [templates, setTemplates] = useState([]);
  const [ratingScales, setRatingScales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [detailId, setDetailId] = useState(null);
  const [formState, setFormState] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchAppraisalTemplates(), fetchRatingScales()])
      .then(([tplData, scaleData]) => {
        if (!cancelled) {
          setTemplates(tplData);
          setRatingScales(scaleData);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            getApiErrorMessage(err, "Unable to load appraisal templates."),
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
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
    if (!query) return templates;

    return templates.filter((tpl) =>
      [
        tpl.name,
        tpl.templateCode,
        tpl.description,
        tpl.ratingScale?.name,
        ...(tpl.competencies || []).map((c) => c.competencyName),
      ].some((val) => String(val || "").toLowerCase().includes(query)),
    );
  }, [templates, search]);

  const stats = useMemo(() => {
    const predefined = templates.filter((tpl) => tpl.predefined).length;
    const totalCompetencies = templates.reduce(
      (sum, tpl) => sum + (tpl.competencies?.length || 0),
      0,
    );

    return {
      total: templates.length,
      predefined,
      custom: templates.length - predefined,
      totalCompetencies,
    };
  }, [templates]);

  const detailTemplate = templates.find((tpl) => tpl.id === detailId);
  const hasFilters = Boolean(search.trim());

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

  const handleSaveTemplate = async (payload) => {
    try {
      const isEdit = Boolean(
        formState?.mode === "edit" && formState.template?.id,
      );
      const saved = isEdit
        ? await updateAppraisalTemplate(formState.template.id, payload)
        : await createAppraisalTemplate(payload);

      setTemplates((prev) =>
        isEdit
          ? prev.map((t) => (t.id === saved.id ? saved : t))
          : [saved, ...prev],
      );
      setFormState(null);
      setError("");
      setNotice(
        `Appraisal template "${saved.name}" ${isEdit ? "updated" : "created"}.`,
      );
    } catch (err) {
      throw new Error(
        getApiErrorMessage(err, "Unable to save appraisal template."),
        { cause: err },
      );
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleteTarget.predefined) return;

    try {
      await deleteAppraisalTemplate(deleteTarget.id);
      setTemplates((prev) => prev.filter((t) => t.id !== deleteTarget.id));
      setNotice(`Appraisal template "${deleteTarget.name}" deleted.`);
      setError("");
      if (detailId === deleteTarget.id) setDetailId(null);
    } catch (err) {
      setError(
        getApiErrorMessage(err, "Unable to delete appraisal template."),
      );
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <main className={styles.page}>
      <PerformanceHeader
        icon={FileSpreadsheet}
        title="Appraisal Templates"
        description="Configure KRA vs Competency weight splits, rating scales, competencies, and review workflows."
        actions={
          canManage ? (
            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.primary}`}
              onClick={openCreateForm}
            >
              <Plus size={16} />
              New Appraisal Template
            </button>
          ) : null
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
            aria-label="Dismiss notice"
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
            <strong>{loading ? "—" : stats.total}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.statIconPurple}`}>
            <FileSpreadsheet size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Default</span>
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
            <span className={styles.statLabel}>Competencies</span>
            <strong>{loading ? "—" : stats.totalCompetencies}</strong>
          </div>
        </article>
      </section>

      <section
        className={styles.toolbar}
        aria-label="Appraisal template filters"
      >
        <div className={styles.searchBox}>
          <Search size={16} />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search appraisal templates, codes, or competencies..."
            aria-label="Search appraisal templates"
          />
        </div>

        <span className={styles.resultCount}>
          Showing {filteredTemplates.length} of {templates.length} templates
        </span>
      </section>

      {loading ? (
        <section className={styles.emptyState}>
          <h2>Loading appraisal templates...</h2>
          <p>Fetching appraisal templates from the server.</p>
        </section>
      ) : filteredTemplates.length > 0 ? (
        <section className={styles.cardGrid}>
          {filteredTemplates.map((tpl) => (
            <AppraisalTemplateCard
              key={tpl.id}
              template={tpl}
              canManage={canManage}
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

          <h2>No appraisal templates found</h2>
          <p>
            {hasFilters
              ? "No appraisal template matches your search. Try a different keyword."
              : "Create your first appraisal template to define scoring rules and competencies."}
          </p>

          {hasFilters ? (
            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.secondary}`}
              onClick={() => setSearch("")}
            >
              Clear search
            </button>
          ) : canManage ? (
            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.primary}`}
              onClick={openCreateForm}
            >
              <Plus size={16} />
              New Appraisal Template
            </button>
          ) : null}
        </section>
      )}

      {detailTemplate ? (
        <AppraisalTemplateDetailsModal
          template={detailTemplate}
          canEdit={canManage}
          onClose={() => setDetailId(null)}
          onEdit={openEditForm}
        />
      ) : null}

      {canManage && formState ? (
        <AppraisalTemplateFormModal
          template={formState.mode === "edit" ? formState.template : null}
          ratingScales={ratingScales}
          onClose={() => setFormState(null)}
          onSave={handleSaveTemplate}
        />
      ) : null}

      {canManage && deleteTarget ? (
        <ConfirmDialog
          title="Delete appraisal template"
          message={`Delete "${deleteTarget.name}"? This cannot be undone.`}
          confirmLabel="Delete Template"
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleDelete}
        />
      ) : null}
    </main>
  );
}

export default AppraisalTemplates;
