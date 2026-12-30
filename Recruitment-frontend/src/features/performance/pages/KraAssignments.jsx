import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import {
  CheckCircle2,
  CircleAlert,
  CircleCheckBig,
  Clock3,
  Plus,
  Search,
  TrendingUp,
  UserCheck,
  X,
} from "lucide-react";

import { formatAssignmentStatus } from "../utils/performanceLabels";
import {
  canAssignKra,
  isDeptManagerUser,
  isHrOrAdminUser,
} from "../utils/performancePermissions";
import {
  deleteKraAssignment,
  fetchAssignableEmployees,
  fetchKraAssignments,
  fetchKraTemplates,
  getApiErrorMessage,
} from "../services/performanceApi";
import AssignKraModal from "../components/AssignKraModal";
import AssignmentDetailsModal from "../components/AssignmentDetailsModal";
import AssignmentsTable from "../components/AssignmentsTable";
import EditKraAssignmentModal from "../components/EditKraAssignmentModal";
import buttonStyles from "../components/Buttons.module.css";
import ConfirmDialog from "../components/ConfirmDialog";
import PerformanceHeader from "../components/PerformanceHeader";
import styles from "./KraAssignments.module.css";

const ASSIGNMENT_STATUSES = [
  "ASSIGNED",
  "ACKNOWLEDGED",
  "IN_PROGRESS",
  "LOCKED",
  "COMPLETED",
  "CANCELLED",
];

function KraAssignments() {
  const currentUser = useSelector((state) => state.auth.user);
  const isHrOrAdmin = isHrOrAdminUser(currentUser);
  const canAssign = canAssignKra(currentUser);
  const canManageTeam = isHrOrAdmin || isDeptManagerUser(currentUser);

  const [assignments, setAssignments] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [templateFilter, setTemplateFilter] = useState("");

  const [showAssignModal, setShowAssignModal] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const requests = [
      fetchKraAssignments(),
      canManageTeam ? fetchKraTemplates() : Promise.resolve([]),
      canAssign ? fetchAssignableEmployees() : Promise.resolve([]),
    ];

    Promise.all(requests)
      .then(([assignData, tplData, empData]) => {
        if (!cancelled) {
          setAssignments(assignData);
          setTemplates(tplData);
          setEmployees(empData);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getApiErrorMessage(err, "Unable to load KRA goals."));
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
  }, [canAssign, canManageTeam]);

  useEffect(() => {
    if (!notice) return undefined;
    const timeout = setTimeout(() => setNotice(""), 4500);
    return () => clearTimeout(timeout);
  }, [notice]);

  const filteredAssignments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assignments.filter((item) => {
      if (statusFilter && item.status !== statusFilter) return false;
      if (templateFilter && String(item.templateId) !== templateFilter) {
        return false;
      }
      if (!q) return true;
      return [
        item.assignmentCode,
        item.employeeName,
        item.employeeCode,
        item.employeeDesignationTitle,
        item.employeeDepartmentName,
        item.templateName,
        item.reviewCycle,
      ].some((v) => String(v || "").toLowerCase().includes(q));
    });
  }, [assignments, search, statusFilter, templateFilter]);

  const stats = useMemo(() => {
    const active = assignments.filter((a) => a.status !== "CANCELLED");
    const inProgress = assignments.filter(
      (a) =>
        a.status === "ASSIGNED" ||
        a.status === "ACKNOWLEDGED" ||
        a.status === "IN_PROGRESS",
    ).length;
    const completed = assignments.filter(
      (a) => a.status === "COMPLETED",
    ).length;
    const avgProgress =
      active.length > 0
        ? Math.round(
            active.reduce((sum, a) => sum + (Number(a.overallProgress) || 0), 0) /
              active.length,
          )
        : 0;
    return {
      total: assignments.length,
      inProgress,
      completed,
      avgProgress,
    };
  }, [assignments]);

  const selectedAssignment = assignments.find(
    (a) => a.id === selectedAssignmentId,
  );

  const handleCreated = (result) => {
    const createdList = Array.isArray(result?.assignments)
      ? result.assignments
      : [];
    setAssignments((prev) => [...createdList, ...prev]);
    setShowAssignModal(false);
    setNotice(
      `Assigned KRA goals to ${createdList.length} employee${createdList.length === 1 ? "" : "s"}.`,
    );
  };

  const handleAssignmentUpdated = (updated, message) => {
    setAssignments((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item)),
    );
    setNotice(message);
  };

  const handleDeleteAssignment = async () => {
    if (!deleteTarget) return;
    try {
      await deleteKraAssignment(deleteTarget.id);
      setAssignments((prev) =>
        prev.filter((item) => item.id !== deleteTarget.id),
      );
      if (selectedAssignmentId === deleteTarget.id) {
        setSelectedAssignmentId(null);
      }
      setNotice(`Assignment ${deleteTarget.assignmentCode} deleted.`);
      setError("");
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to delete assignment."));
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <main className={styles.page}>
      <PerformanceHeader
        icon={UserCheck}
        title={isHrOrAdmin ? "KRA Assignments" : "My KRA Goals"}
        description={
          isHrOrAdmin
            ? "Assign KRA templates with employee-specific targets and monitor goal progress."
            : "Acknowledge your assigned KRA goals and keep your progress updated before appraisal cycles."
        }
        actions={
          canAssign ? (
            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.primary}`}
              onClick={() => setShowAssignModal(true)}
            >
              <Plus size={16} />
              Assign KRA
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
            aria-label="Dismiss notification"
          >
            <X size={15} />
          </button>
        </div>
      ) : null}

      <section className={styles.statsGrid}>
        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.blue}`}>
            <UserCheck size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Total Goal Sets</span>
            <strong>{loading ? "—" : stats.total}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.amber}`}>
            <Clock3 size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Active / In Progress</span>
            <strong>{loading ? "—" : stats.inProgress}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.green}`}>
            <CheckCircle2 size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Completed</span>
            <strong>{loading ? "—" : stats.completed}</strong>
          </div>
        </article>

        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.purple}`}>
            <TrendingUp size={18} />
          </span>
          <div>
            <span className={styles.statLabel}>Avg Goal Progress</span>
            <strong>{loading ? "—" : `${stats.avgProgress}%`}</strong>
          </div>
        </article>
      </section>

      <section className={styles.toolbar} aria-label="Assignment filters">
        <div className={styles.searchBox}>
          <Search size={16} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by employee, code, template, or period..."
            aria-label="Search assignments"
          />
        </div>

        <select
          className={styles.filterSelect}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          {ASSIGNMENT_STATUSES.map((status) => (
            <option key={status} value={status}>
              {formatAssignmentStatus(status)}
            </option>
          ))}
        </select>

        {templates.length > 0 ? (
          <select
            className={styles.filterSelect}
            value={templateFilter}
            onChange={(e) => setTemplateFilter(e.target.value)}
            aria-label="Filter by template"
          >
            <option value="">All templates</option>
            {templates.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.name}
              </option>
            ))}
          </select>
        ) : null}

        <span className={styles.resultCount}>
          Showing {filteredAssignments.length} of {assignments.length}
        </span>
      </section>

      <AssignmentsTable
        assignments={filteredAssignments}
        loading={loading}
        isHrOrAdmin={isHrOrAdmin}
        currentUser={currentUser}
        onView={setSelectedAssignmentId}
        onEdit={setEditTarget}
        onDelete={setDeleteTarget}
      />

      {canAssign && showAssignModal ? (
        <AssignKraModal
          templates={templates}
          employees={employees}
          onClose={() => setShowAssignModal(false)}
          onCreated={handleCreated}
        />
      ) : null}

      {canAssign && editTarget ? (
        <EditKraAssignmentModal
          assignment={editTarget}
          templates={templates}
          employees={employees}
          onClose={() => setEditTarget(null)}
          onUpdated={(updated, message) => {
            setEditTarget(null);
            handleAssignmentUpdated(updated, message);
          }}
        />
      ) : null}

      {selectedAssignment ? (
        <AssignmentDetailsModal
          key={`${selectedAssignment.id}-${selectedAssignment.updatedAt}`}
          assignment={selectedAssignment}
          templates={templates}
          currentUser={currentUser}
          onClose={() => setSelectedAssignmentId(null)}
          onUpdated={handleAssignmentUpdated}
        />
      ) : null}

      {deleteTarget ? (
        <ConfirmDialog
          title="Delete assignment"
          message={`Delete assignment ${deleteTarget.assignmentCode} for ${deleteTarget.employeeName}? This cannot be undone.`}
          confirmLabel="Delete Assignment"
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleDeleteAssignment}
        />
      ) : null}
    </main>
  );
}

export default KraAssignments;
