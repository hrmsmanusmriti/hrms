const EMPLOYEE_TASK_EDITABLE_STATUSES = [
  "DRAFT",
  "ASSIGNED",
  "ACKNOWLEDGED",
  "IN_PROGRESS",
];

const TARGET_EDITABLE_ASSIGNMENT_STATUSES = [
  "DRAFT",
  "ASSIGNED",
  "ACKNOWLEDGED",
  "IN_PROGRESS",
];

const LOCKABLE_ASSIGNMENT_STATUSES = [
  "ASSIGNED",
  "ACKNOWLEDGED",
  "IN_PROGRESS",
  "SUBMITTED",
  "REVIEWED",
];

const COMPLETABLE_ASSIGNMENT_STATUSES = [
  ...LOCKABLE_ASSIGNMENT_STATUSES,
  "LOCKED",
];

export function isHrOrAdminUser(user) {
  return user?.roleCode === "HR_ADMIN" || user?.roleCode === "ADMIN";
}

export function isDeptManagerUser(user) {
  return user?.roleCode === "DEPT_MANAGER";
}

export function canManageKraTemplates(user) {
  return isHrOrAdminUser(user);
}

export function canAssignKra(user) {
  return isHrOrAdminUser(user);
}

export function canManageAppraisalTemplates(user) {
  return isHrOrAdminUser(user);
}

export function canManageAppraisalCycles(user) {
  return isHrOrAdminUser(user);
}

export function getKraAssignmentPermissions(assignment, user) {
  if (assignment?.permissions) {
    const p = assignment.permissions;
    return {
      ...p,
      canUpdateAssignedTargets: Boolean(
        p.canUpdateAssignedTargets ??
          (p.canEditTargetFields && p.isHrOrAdmin && !p.isAssignee),
      ),
      canSaveTask: Boolean(p.canEditTargetFields || p.canEditEmployeeFields),
      hasAnyWorkflowAction: Boolean(
        p.canAcknowledge ||
          p.canLockGoals ||
          p.canMarkCompleted ||
          p.canCancel,
      ),
    };
  }

  const status = String(assignment?.status || "");
  const actorId = Number(user?.employeeId || 0);
  const assigneeId = Number(assignment?.employeeId || 0);
  const reviewerId =
    assignment?.reviewerEmployeeId !== null &&
    assignment?.reviewerEmployeeId !== undefined
      ? Number(assignment.reviewerEmployeeId)
      : null;
  const empDeptId = Number(assignment?.employeeDepartmentId || 0);

  const isHrOrAdmin = isHrOrAdminUser(user);
  const isAssignee = actorId > 0 && assigneeId === actorId;
  const isAssignedReviewer =
    !isAssignee && reviewerId !== null && reviewerId === actorId;
  const isDeptManager =
    !isAssignee &&
    isDeptManagerUser(user) &&
    empDeptId > 0 &&
    empDeptId === Number(user?.departmentId || 0);
  const isReviewer = isAssignedReviewer || isDeptManager;
  const isFrozen =
    status === "LOCKED" || status === "COMPLETED" || status === "CANCELLED";

  const isTargetEditableStage =
    TARGET_EDITABLE_ASSIGNMENT_STATUSES.includes(status);
  const canEditTargetFields =
    isTargetEditableStage && !isAssignee && isHrOrAdmin;
  const canUpdateAssignedTargets =
    isTargetEditableStage && isHrOrAdmin && !isAssignee;
  const canEditEmployeeFields =
    isAssignee && EMPLOYEE_TASK_EDITABLE_STATUSES.includes(status);
  const canEditReviewerFields = !isFrozen && isReviewer;

  const canAcknowledge = isAssignee && status === "ASSIGNED";
  const canLockGoals =
    isHrOrAdmin && LOCKABLE_ASSIGNMENT_STATUSES.includes(status);
  const canMarkCompleted =
    isHrOrAdmin && COMPLETABLE_ASSIGNMENT_STATUSES.includes(status);
  const canCancel = isHrOrAdmin && !isFrozen;
  const canDelete =
    isHrOrAdmin && status !== "COMPLETED" && status !== "LOCKED";

  return {
    isAssignee,
    isAssignedReviewer,
    isDeptManager,
    isHrOrAdmin,
    isFrozen,
    canEditTargetFields,
    canUpdateAssignedTargets,
    canEditEmployeeFields,
    canEditReviewerFields,
    canSaveTask: canEditTargetFields || canEditEmployeeFields,
    canAcknowledge,
    canLockGoals,
    canMarkCompleted,
    canCancel,
    canDelete,
    hasAnyWorkflowAction: Boolean(
      canAcknowledge ||
        canLockGoals ||
        canMarkCompleted ||
        canCancel,
    ),
  };
}

export function getEmployeeAppraisalPermissions(appraisal, user) {
  if (appraisal?.permissions) {
    return appraisal.permissions;
  }

  const status = String(appraisal?.status || "");
  const actorId = Number(user?.employeeId || 0);
  const employeeId = Number(appraisal?.employeeId || 0);
  const reviewerId =
    appraisal?.reviewerId !== null && appraisal?.reviewerId !== undefined
      ? Number(appraisal.reviewerId)
      : null;
  const empDeptId = Number(appraisal?.employeeDepartmentId || 0);
  const includeSelfReview = Boolean(appraisal?.includeSelfReview ?? true);
  const includeManagerReview = Boolean(appraisal?.includeManagerReview ?? true);
  const includeHrReview = Boolean(appraisal?.includeHrReview ?? true);

  const isHrOrAdmin = isHrOrAdminUser(user);
  const isEmployeeSelf = actorId > 0 && employeeId === actorId;
  const isAssignedReviewer =
    !isEmployeeSelf && reviewerId !== null && reviewerId === actorId;
  const isDeptManager =
    !isEmployeeSelf &&
    isDeptManagerUser(user) &&
    empDeptId > 0 &&
    empDeptId === Number(user?.departmentId || 0);
  const isReviewer = isAssignedReviewer || isDeptManager;

  const canEditSelfReview =
    isEmployeeSelf &&
    includeSelfReview &&
    (status === "PENDING_SELF" || status === "DRAFT");

  const canEditManagerReview =
    !isEmployeeSelf &&
    includeManagerReview &&
    (isReviewer || (isHrOrAdmin && reviewerId === null)) &&
    (status === "SELF_SUBMITTED" ||
      (status === "PENDING_SELF" && !includeSelfReview));

  const canHrApprove =
    isHrOrAdmin &&
    !isEmployeeSelf &&
    includeHrReview &&
    (status === "MANAGER_REVIEWED" ||
      (status === "SELF_SUBMITTED" && !includeManagerReview) ||
      (status === "PENDING_SELF" &&
        !includeSelfReview &&
        !includeManagerReview));

  const canAcknowledge = isEmployeeSelf && status === "HR_APPROVED";

  return {
    isHrOrAdmin,
    isEmployeeSelf,
    isAssignedReviewer,
    isDeptManager,
    canEditSelfReview,
    canEditManagerReview,
    canHrApprove,
    canAcknowledge,
  };
}

export function getTemplateReviewerScope(template) {
  const code = String(template?.templateCode || "").toLowerCase();
  const role = String(template?.role || "").toLowerCase();
  const name = String(template?.name || "").toLowerCase();
  const dept = String(template?.department || "").toLowerCase();

  if (
    code === "tpl_hr_executive" ||
    /\bhr\b/.test(role) ||
    /\bhr\b/.test(name) ||
    dept === "human resources"
  ) {
    return "HR";
  }

  if (
    code === "tpl_manager" ||
    role.includes("manager") ||
    name.includes("manager") ||
    dept === "management"
  ) {
    return "MANAGER";
  }

  return "STANDARD";
}

export function getEligibleReviewersForTemplate(
  employees = [],
  template = null,
  excludedEmployeeIds = [],
) {
  const excluded = new Set(excludedEmployeeIds.map((id) => Number(id)));
  const scope = getTemplateReviewerScope(template);
  const allowedRoles =
    scope === "HR"
      ? ["ADMIN"]
      : scope === "MANAGER"
        ? ["ADMIN", "HR_ADMIN"]
        : ["ADMIN", "HR_ADMIN", "DEPT_MANAGER"];

  return employees.filter(
    (emp) =>
      !excluded.has(Number(emp.id)) && allowedRoles.includes(emp.roleCode),
  );
}

export function getEligibleEmployeesForTemplate(
  employees = [],
  template = null,
) {
  if (!template) return employees;

  const scope = getTemplateReviewerScope(template);
  if (scope === "HR") {
    return employees.filter((emp) => emp.roleCode === "HR_ADMIN");
  }
  if (scope === "MANAGER") {
    return employees.filter((emp) => emp.roleCode === "DEPT_MANAGER");
  }

  const nonLeadership = employees.filter(
    (emp) => emp.roleCode === "EMPLOYEE" || emp.roleCode === "INTERVIEWER",
  );
  if (template.designationId) {
    return nonLeadership.filter(
      (emp) => Number(emp.designationId) === Number(template.designationId),
    );
  }

  const tplRole = String(template.role || "").trim().toLowerCase();
  if (tplRole && tplRole !== "all roles") {
    return nonLeadership.filter(
      (emp) => String(emp.designationTitle || "").trim().toLowerCase() === tplRole,
    );
  }

  return nonLeadership;
}
