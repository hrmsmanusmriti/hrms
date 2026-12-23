import { getEmployeeAppraisalPermissions } from "./performancePermissions";

export const ROLE_LABELS = {
  ADMIN: "Admin",
  HR_ADMIN: "HR Admin",
  DEPT_MANAGER: "Department Manager",
  INTERVIEWER: "Interviewer",
  EMPLOYEE: "Employee",
};

export const ASSIGNMENT_STATUS_LABELS = {
  DRAFT: "Draft",
  ASSIGNED: "Assigned",
  ACKNOWLEDGED: "Acknowledged",
  IN_PROGRESS: "In Progress",
  SUBMITTED: "Submitted for Review",
  REVIEWED: "Reviewed",
  LOCKED: "Locked",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export const TASK_STATUS_LABELS = {
  PENDING: "Not Started",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
};

export const APPRAISAL_STATUS_LABELS = {
  DRAFT: "Draft",
  PENDING_SELF: "Awaiting Self-Review",
  SELF_SUBMITTED: "Awaiting Manager Review",
  MANAGER_REVIEWED: "Awaiting HR Approval",
  HR_APPROVED: "Ready for Acknowledgment",
  COMPLETED: "Completed",
};

export const CYCLE_STATUS_LABELS = {
  DRAFT: "Draft",
  ACTIVE: "Active",
  CLOSED: "Closed",
  CANCELLED: "Cancelled",
};

export const FALLBACK_LABELS = {
  COMPETENCY_ONLY: "Score 100% on Competencies if KRAs missing",
  BLOCK_IF_MISSING: "Require active KRA assignment for all employees",
};

export function formatRoleLabel(roleCode) {
  return ROLE_LABELS[roleCode] || roleCode || "Employee";
}

export function formatAssignmentStatus(status) {
  return ASSIGNMENT_STATUS_LABELS[status] || status || "—";
}

export function formatTaskStatus(status) {
  return TASK_STATUS_LABELS[status] || status || "—";
}

export function formatAppraisalStatus(status) {
  return APPRAISAL_STATUS_LABELS[status] || status || "—";
}

export function formatCycleStatus(status) {
  return CYCLE_STATUS_LABELS[status] || status || "—";
}

export function getRatingScaleLabel(scale, value) {
  if (value === null || value === undefined || value === "") return "";
  const num = Number(value);
  const match = (scale?.labels || []).find((l) => Number(l.value) === num);
  return match ? `${num} — ${match.label}` : String(num);
}

export function getAppraisalNextAction(appraisal, currentUser) {
  const perms = getEmployeeAppraisalPermissions(appraisal, currentUser);

  if (perms.canEditSelfReview) {
    return { label: "Start Self-Review", urgent: true };
  }
  if (perms.canEditManagerReview) {
    return { label: "Submit Manager Review", urgent: true };
  }
  if (perms.canHrApprove) {
    return { label: "Review & Approve", urgent: true };
  }
  if (perms.canAcknowledge) {
    return { label: "Acknowledge Rating", urgent: true };
  }
  return { label: "View Details", urgent: false };
}
