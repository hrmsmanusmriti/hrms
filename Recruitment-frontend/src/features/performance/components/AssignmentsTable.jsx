import { Eye, Pencil, Trash2 } from "lucide-react";

import { formatDate } from "../data/kraTemplates";
import { formatAssignmentStatus } from "../utils/performanceLabels";
import { getKraAssignmentPermissions } from "../utils/performancePermissions";
import buttonStyles from "./Buttons.module.css";
import styles from "./AssignmentsTable.module.css";

function AssignmentsTable({
  assignments = [],
  loading = false,
  isHrOrAdmin = false,
  currentUser,
  onView,
  onEdit,
  onDelete,
}) {
  return (
    <section className={styles.panel}>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Code</th>
              <th>Employee</th>
              <th>KRA Template</th>
              <th>Period &amp; Due</th>
              <th>Goal Progress</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className={styles.emptyCell}>
                  Loading KRA goals...
                </td>
              </tr>
            ) : assignments.length === 0 ? (
              <tr>
                <td colSpan={7} className={styles.emptyCell}>
                  {isHrOrAdmin
                    ? 'No KRA assignments found yet. Click "Assign KRA" to assign goals.'
                    : "No KRA goals have been assigned to you yet."}
                </td>
              </tr>
            ) : (
              assignments.map((item) => {
                const rowPerms = getKraAssignmentPermissions(item, currentUser);
                const needsAck = rowPerms.canAcknowledge;
                const canActOnRow =
                  rowPerms.canSaveTask || rowPerms.hasAnyWorkflowAction;
                return (
                  <tr key={item.id}>
                    <td>
                      <div className={styles.primaryText}>
                        {item.assignmentCode}
                      </div>
                    </td>
                    <td>
                      <div className={styles.primaryText}>
                        {item.employeeName}
                        {needsAck ? (
                          <span className={styles.youTag}>(You)</span>
                        ) : null}
                      </div>
                      <div className={styles.secondaryText}>
                        {item.employeeCode} ·{" "}
                        {item.employeeDesignationTitle ||
                          item.employeeDepartmentName ||
                          item.department}
                      </div>
                    </td>
                    <td>
                      <div className={styles.primaryText}>
                        {item.templateName}
                      </div>
                      <div className={styles.secondaryText}>
                        {item.totalTasks} goal
                        {item.totalTasks === 1 ? "" : "s"}
                      </div>
                    </td>
                    <td>
                      <div className={styles.primaryText}>
                        {item.reviewCycle}
                      </div>
                      <div className={styles.secondaryText}>
                        Due {formatDate(item.dueDate)}
                      </div>
                    </td>
                    <td>
                      <div className={styles.progressWrap}>
                        <div className={styles.progressMeta}>
                          <span>{item.overallProgress}%</span>
                          <span>
                            {item.completedTasks}/{item.totalTasks}
                          </span>
                        </div>
                        <div className={styles.progressTrack}>
                          <span
                            className={`${styles.progressFill} ${
                              item.overallProgress >= 100
                                ? styles.progressComplete
                                : ""
                            }`}
                            style={{
                              width: `${Math.min(Math.max(item.overallProgress, 0), 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                    </td>
                    <td>
                      <span
                        className={`${styles.badge} ${
                          styles[`status${item.status}`] || ""
                        }`}
                      >
                        {formatAssignmentStatus(item.status)}
                      </span>
                    </td>
                    <td>
                      <div className={styles.actionsCell}>
                        <button
                          type="button"
                          className={`${buttonStyles.button} ${
                            needsAck
                              ? buttonStyles.primary
                              : buttonStyles.secondary
                          } ${styles.actionPrimaryBtn}`}
                          onClick={() => onView(item.id)}
                        >
                          <Eye size={14} />
                          {needsAck
                            ? "Acknowledge"
                            : canActOnRow
                              ? "Update / View"
                              : "View"}
                        </button>
                        {isHrOrAdmin ? (
                          <>
                            <button
                              type="button"
                              className={`${buttonStyles.button} ${buttonStyles.secondary} ${buttonStyles.iconOnly}`}
                              disabled={rowPerms.isFrozen}
                              title={
                                rowPerms.isFrozen
                                  ? "Locked, completed, or cancelled assignments cannot be edited"
                                  : "Edit assignment details"
                              }
                              aria-label={`Edit ${item.assignmentCode}`}
                              onClick={() => onEdit?.(item)}
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              className={`${buttonStyles.button} ${buttonStyles.danger} ${buttonStyles.iconOnly}`}
                              disabled={!rowPerms.canDelete}
                              title={
                                !rowPerms.canDelete
                                  ? "Completed or locked goals cannot be deleted"
                                  : "Delete assignment"
                              }
                              aria-label={`Delete ${item.assignmentCode}`}
                              onClick={() => onDelete(item)}
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default AssignmentsTable;
