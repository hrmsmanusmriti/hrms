import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import {
  CircleAlert,
  CircleCheckBig,
  ClipboardList,
  Layers,
  ListChecks,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

import {
  formatWeightage,
  getTotalWeightage,
  TARGET_WEIGHTAGE,
} from "../data/kraTemplates";
import {
  createKraItem,
  createKraTemplate,
  deleteKraItem,
  deleteKraTemplate,
  fetchDepartmentsAndDesignations,
  fetchKraItems,
  fetchKraTemplates,
  getApiErrorMessage,
  updateKraItem,
  updateKraTemplate,
} from "../services/performanceApi";
import buttonStyles from "../components/Buttons.module.css";
import ConfirmDialog from "../components/ConfirmDialog";
import KraItemFormModal from "../components/KraItemFormModal";
import PerformanceHeader from "../components/PerformanceHeader";
import TemplateCard from "../components/TemplateCard";
import TemplateDetailsModal from "../components/TemplateDetailsModal";
import TemplateFormModal from "../components/TemplateFormModal";
import { canManageKraTemplates } from "../utils/performancePermissions";
import styles from "./KraTemplates.module.css";

function KraTemplates() {
  const currentUser = useSelector((state) => state.auth.user);
  const canManage = canManageKraTemplates(currentUser);

  const [activeTab, setActiveTab] = useState("templates");
  const [templates, setTemplates] = useState([]);
  const [kraItems, setKraItems] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [detailId, setDetailId] = useState(null);
  const [formState, setFormState] = useState(null);
  const [itemFormState, setItemFormState] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteItemTarget, setDeleteItemTarget] = useState(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      fetchKraTemplates(),
      fetchKraItems(),
      fetchDepartmentsAndDesignations().catch(() => ({
        departments: [],
        designations: [],
      })),
    ])
      .then(([tplData, itemsData, meta]) => {
        if (!cancelled) {
          setTemplates(tplData);
          setKraItems(itemsData);
          setDesignations(meta?.designations || []);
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

  const roles = useMemo(() => {
    const source = activeTab === "templates" ? templates : kraItems;
    return [
      ...new Set(
        source.map(
          (item) => item.role || item.designationTitle || item.department,
        ),
      ),
    ]
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
  }, [activeTab, templates, kraItems]);

  const filteredTemplates = useMemo(() => {
    const query = search.trim().toLowerCase();

    return templates.filter((template) => {
      const tplRole =
        template.role || template.designationTitle || template.department;
      const matchesRole = roleFilter === "all" || tplRole === roleFilter;

      if (!matchesRole) return false;
      if (!query) return true;

      return [
        template.name,
        tplRole,
        template.description,
        ...template.kras.map((kra) => kra.title),
      ].some((value) => String(value || "").toLowerCase().includes(query));
    });
  }, [templates, search, roleFilter]);

  const filteredKraItems = useMemo(() => {
    const query = search.trim().toLowerCase();

    return kraItems.filter((item) => {
      const itemRole = item.role || item.designationTitle || item.department;
      const matchesRole = roleFilter === "all" || itemRole === roleFilter;

      if (!matchesRole) return false;
      if (!query) return true;

      return [
        item.title,
        itemRole,
        item.kpiMetric,
        item.description,
      ].some((value) => String(value || "").toLowerCase().includes(query));
    });
  }, [kraItems, search, roleFilter]);

  const stats = useMemo(() => {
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
      totalKraItems: kraItems.length,
      balanced,
    };
  }, [templates, kraItems]);

  const detailTemplate = templates.find(
    (template) => template.id === detailId,
  );

  const hasFilters = Boolean(search.trim()) || roleFilter !== "all";

  const clearFilters = () => {
    setSearch("");
    setRoleFilter("all");
  };

  const switchTab = (tab) => {
    setActiveTab(tab);
    clearFilters();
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

  const openCreateKraItem = () => {
    setNotice("");
    setError("");
    setItemFormState({ mode: "create" });
  };

  const openEditKraItem = (item) => {
    setNotice("");
    setError("");
    setItemFormState({ mode: "edit", item });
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

      const refreshedItems = await fetchKraItems().catch(() => null);
      if (refreshedItems) setKraItems(refreshedItems);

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
      const refreshedItems = await fetchKraItems().catch(() => null);
      if (refreshedItems) setKraItems(refreshedItems);

      setNotice(`Template "${deleteTarget.name}" deleted.`);
      setError("");
      if (detailId === deleteTarget.id) setDetailId(null);
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to delete template."));
    } finally {
      setDeleteTarget(null);
    }
  };

  const handleSaveKraItem = async (payload) => {
    try {
      if (itemFormState?.mode === "edit" && itemFormState.item) {
        const updated = await updateKraItem(itemFormState.item.id, payload);
        setKraItems((prev) =>
          prev.map((it) => (it.id === updated.id ? updated : it)),
        );
        const refreshedTemplates = await fetchKraTemplates().catch(() => null);
        if (refreshedTemplates) setTemplates(refreshedTemplates);
        setNotice(`KRA item "${updated.title}" updated.`);
      } else {
        const created = await createKraItem(payload);
        setKraItems((prev) => [created, ...prev]);
        setNotice(`KRA item "${created.title}" created.`);
      }

      setItemFormState(null);
      setError("");
    } catch (err) {
      throw new Error(getApiErrorMessage(err, "Unable to save KRA item."), {
        cause: err,
      });
    }
  };

  const handleDeleteKraItem = async () => {
    if (!deleteItemTarget || deleteItemTarget.predefined) return;

    try {
      await deleteKraItem(deleteItemTarget.id);
      setKraItems((prev) => prev.filter((it) => it.id !== deleteItemTarget.id));
      setNotice(`KRA item "${deleteItemTarget.title}" deleted.`);
      setError("");
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to delete KRA item."));
    } finally {
      setDeleteItemTarget(null);
    }
  };

  return (
    <main className={styles.page}>
      <PerformanceHeader
        icon={ClipboardList}
        title="KRA Templates"
        description="Create reusable role-based KRA items in the library, then select them to build role templates."
        actions={
          canManage ? (
            <div className={styles.headerActions}>
              <button
                type="button"
                className={`${buttonStyles.button} ${
                  activeTab === "items"
                    ? buttonStyles.primary
                    : buttonStyles.secondary
                }`}
                onClick={openCreateKraItem}
              >
                <Plus size={16} />
                Add KRA Item
              </button>
              <button
                type="button"
                className={`${buttonStyles.button} ${
                  activeTab === "templates"
                    ? buttonStyles.primary
                    : buttonStyles.secondary
                }`}
                onClick={openCreateForm}
              >
                <Plus size={16} />
                Add Template
              </button>
            </div>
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
            <span className={styles.statLabel}>KRA library items</span>
            <strong>{loading ? "—" : stats.totalKraItems}</strong>
          </div>
        </article>
      </section>

      <div className={styles.tabBar} role="tablist" aria-label="KRA sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "templates"}
          className={`${styles.tabButton} ${
            activeTab === "templates" ? styles.tabActive : ""
          }`}
          onClick={() => switchTab("templates")}
        >
          <Layers size={15} />
          <span>KRA Templates</span>
          <span className={styles.tabCount}>{templates.length}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "items"}
          className={`${styles.tabButton} ${
            activeTab === "items" ? styles.tabActive : ""
          }`}
          onClick={() => switchTab("items")}
        >
          <ListChecks size={15} />
          <span>KRA Items Library</span>
          <span className={styles.tabCount}>{kraItems.length}</span>
        </button>
      </div>

      <section className={styles.toolbar} aria-label="Filters">
        <div className={styles.searchBox}>
          <Search size={16} />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={
              activeTab === "templates"
                ? "Search templates, roles or KRAs..."
                : "Search KRA items, roles, KPI metrics, or descriptions..."
            }
            aria-label="Search"
          />
        </div>

        <select
          className={styles.filterSelect}
          value={roleFilter}
          onChange={(event) => setRoleFilter(event.target.value)}
          aria-label="Filter by role"
        >
          <option value="all">All roles</option>
          {roles.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>

        <span className={styles.resultCount}>
          {activeTab === "templates"
            ? `Showing ${filteredTemplates.length} of ${templates.length} templates`
            : `Showing ${filteredKraItems.length} of ${kraItems.length} KRA items`}
        </span>
      </section>

      {loading ? (
        <section className={styles.emptyState}>
          <h2>Loading...</h2>
          <p>Fetching KRA templates and library items from the server.</p>
        </section>
      ) : activeTab === "templates" ? (
        filteredTemplates.length > 0 ? (
          <section className={styles.cardGrid}>
            {filteredTemplates.map((template) => (
              <TemplateCard
                key={template.id}
                template={template}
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

            <h2>No templates found</h2>
            <p>
              {hasFilters
                ? "No template matches your search or role filter. Try a different keyword."
                : "Create KRA items in the library, then assemble them into your first role template."}
            </p>

            {hasFilters ? (
              <button
                type="button"
                className={`${buttonStyles.button} ${buttonStyles.secondary}`}
                onClick={clearFilters}
              >
                Clear filters
              </button>
            ) : canManage ? (
              <button
                type="button"
                className={`${buttonStyles.button} ${buttonStyles.primary}`}
                onClick={openCreateForm}
              >
                <Plus size={16} />
                Add Template
              </button>
            ) : null}
          </section>
        )
      ) : filteredKraItems.length > 0 ? (
        <section className={styles.tablePanel}>
          <div className={styles.tableWrap}>
            <table className={styles.itemsTable}>
              <thead>
                <tr>
                  <th>KRA Item</th>
                  <th>Role</th>
                  <th>KPI / Metric</th>
                  <th>Suggested Weight</th>
                  <th>Used In</th>
                  <th>Status</th>
                  {canManage ? <th>Actions</th> : null}
                </tr>
              </thead>
              <tbody>
                {filteredKraItems.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className={styles.itemTitle}>{item.title}</div>
                      {item.description ? (
                        <div className={styles.itemDesc}>{item.description}</div>
                      ) : null}
                    </td>
                    <td>
                      <span className={styles.deptPill}>
                        {item.role || item.designationTitle || item.department}
                      </span>
                    </td>
                    <td>{item.kpiMetric || "—"}</td>
                    <td>
                      {item.defaultWeightage
                        ? formatWeightage(item.defaultWeightage)
                        : "—"}
                    </td>
                    <td>
                      {item.usageCount} template
                      {item.usageCount === 1 ? "" : "s"}
                    </td>
                    <td>
                      <div className={styles.statusGroup}>
                        <span
                          className={`${styles.pill} ${
                            item.status === "ACTIVE"
                              ? styles.pillGreen
                              : styles.pillMuted
                          }`}
                        >
                          {item.status === "ACTIVE" ? "Active" : "Archived"}
                        </span>
                        {item.predefined ? (
                          <span className={`${styles.pill} ${styles.pillPurple}`}>
                            Predefined
                          </span>
                        ) : null}
                      </div>
                    </td>
                    {canManage ? (
                      <td>
                        <div className={styles.rowActions}>
                          <button
                            type="button"
                            className={`${buttonStyles.button} ${buttonStyles.secondary} ${buttonStyles.iconOnly}`}
                            onClick={() => openEditKraItem(item)}
                            title="Edit KRA item"
                            aria-label={`Edit ${item.title}`}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className={`${buttonStyles.button} ${buttonStyles.danger} ${buttonStyles.iconOnly}`}
                            onClick={() => setDeleteItemTarget(item)}
                            disabled={item.predefined || item.usageCount > 0}
                            title={
                              item.predefined
                                ? "Predefined KRA items cannot be deleted"
                                : item.usageCount > 0
                                  ? "Remove from templates before deleting"
                                  : "Delete KRA item"
                            }
                            aria-label={`Delete ${item.title}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className={styles.emptyState}>
          <span className={styles.emptyIcon}>
            <ListChecks size={24} />
          </span>

          <h2>No KRA items found</h2>
          <p>
            {hasFilters
              ? "No KRA item matches your search or role filter."
              : "Create your first reusable KRA item so it can be selected in KRA templates."}
          </p>

          {hasFilters ? (
            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.secondary}`}
              onClick={clearFilters}
            >
              Clear filters
            </button>
          ) : canManage ? (
            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.primary}`}
              onClick={openCreateKraItem}
            >
              <Plus size={16} />
              Add KRA Item
            </button>
          ) : null}
        </section>
      )}

      <p className={styles.footnote}>
        {stats.balanced} of {stats.total} templates are balanced at exactly 100%
        weightage. Changes are saved to the PostgreSQL database.
      </p>

      {detailTemplate ? (
        <TemplateDetailsModal
          template={detailTemplate}
          canEdit={canManage}
          onClose={() => setDetailId(null)}
          onEdit={openEditForm}
        />
      ) : null}

      {canManage && formState ? (
        <TemplateFormModal
          template={formState.mode === "edit" ? formState.template : null}
          templates={templates}
          kraItems={kraItems}
          designations={designations}
          onGoToKraItems={() => {
            setFormState(null);
            switchTab("items");
            openCreateKraItem();
          }}
          onClose={() => setFormState(null)}
          onSave={handleSaveTemplate}
        />
      ) : null}

      {canManage && itemFormState ? (
        <KraItemFormModal
          kraItem={itemFormState.mode === "edit" ? itemFormState.item : null}
          kraItems={kraItems}
          designations={designations}
          onClose={() => setItemFormState(null)}
          onSave={handleSaveKraItem}
        />
      ) : null}

      {canManage && deleteTarget ? (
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

      {canManage && deleteItemTarget ? (
        <ConfirmDialog
          title="Delete KRA item"
          message={`Delete "${deleteItemTarget.title}" from the KRA Items Library? This action cannot be undone.`}
          confirmLabel="Delete KRA Item"
          onCancel={() => setDeleteItemTarget(null)}
          onConfirm={handleDeleteKraItem}
        />
      ) : null}
    </main>
  );
}

export default KraTemplates;
