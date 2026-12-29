import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import {
  ASSIGNMENT_STATUS_TRANSITIONS,
  AssignmentStatus,
  EmployeeAppraisalStatus,
} from '../common/performance.constants';

export interface PerformanceActor {
  employeeId: number;
  email: string;
  roleCode: string;
  departmentId: number;
  actorType: string;
}

export interface KraAssignmentPermissions {
  isAssignee: boolean;
  isAssignedReviewer: boolean;
  isDeptManager: boolean;
  isHrOrAdmin: boolean;
  isFrozen: boolean;
  canEditTargetFields: boolean;
  canUpdateAssignedTargets: boolean;
  canEditEmployeeFields: boolean;
  canEditReviewerFields: boolean;
  canSaveTask: boolean;
  canAcknowledge: boolean;
  canSubmitForReview: boolean;
  canMarkReviewed: boolean;
  canReopenToInProgress: boolean;
  canLockGoals: boolean;
  canMarkCompleted: boolean;
  canCancel: boolean;
  canDelete: boolean;
}

export interface EmployeeAppraisalPermissions {
  isHrOrAdmin: boolean;
  isEmployeeSelf: boolean;
  isAssignedReviewer: boolean;
  isDeptManager: boolean;
  canEditSelfReview: boolean;
  canEditManagerReview: boolean;
  canHrApprove: boolean;
  canAcknowledge: boolean;
}

const EMPLOYEE_TASK_EDITABLE_STATUSES: readonly AssignmentStatus[] = [
  'DRAFT',
  'ASSIGNED',
  'ACKNOWLEDGED',
  'IN_PROGRESS',
];

export const TARGET_EDITABLE_ASSIGNMENT_STATUSES: readonly AssignmentStatus[] = [
  'DRAFT',
  'ASSIGNED',
  'ACKNOWLEDGED',
  'IN_PROGRESS',
];

const LOCKABLE_ASSIGNMENT_STATUSES: readonly AssignmentStatus[] = [
  'ASSIGNED',
  'ACKNOWLEDGED',
  'IN_PROGRESS',
  'SUBMITTED',
  'REVIEWED',
];

const COMPLETABLE_ASSIGNMENT_STATUSES: readonly AssignmentStatus[] = [
  ...LOCKABLE_ASSIGNMENT_STATUSES,
  'LOCKED',
];

export function isHrOrAdminRole(roleCode?: string | null): boolean {
  return roleCode === 'HR_ADMIN' || roleCode === 'ADMIN';
}

export function isDeptManagerRole(roleCode?: string | null): boolean {
  return roleCode === 'DEPT_MANAGER';
}

export function getKraAssignmentPermissions(
  actor: PerformanceActor | undefined,
  assignment: {
    employee_id?: number | string;
    employeeId?: number;
    reviewer_employee_id?: number | string | null;
    reviewerEmployeeId?: number | null;
    employee_department_id?: number | string | null;
    employeeDepartmentId?: number | null;
    status: string;
  },
): KraAssignmentPermissions {
  const status = String(assignment.status) as AssignmentStatus;
  const assigneeId = Number(assignment.employee_id ?? assignment.employeeId);
  const rawReviewerId =
    assignment.reviewer_employee_id !== undefined
      ? assignment.reviewer_employee_id
      : assignment.reviewerEmployeeId;
  const reviewerId =
    rawReviewerId !== null && rawReviewerId !== undefined
      ? Number(rawReviewerId)
      : null;
  const empDeptId = Number(
    assignment.employee_department_id ?? assignment.employeeDepartmentId ?? 0,
  );

  const actorId = Number(actor?.employeeId ?? 0);
  const isHrOrAdmin = isHrOrAdminRole(actor?.roleCode);
  const isAssignee = actorId > 0 && assigneeId === actorId;
  const isAssignedReviewer =
    !isAssignee && reviewerId !== null && reviewerId === actorId;
  const isDeptManager =
    !isAssignee &&
    isDeptManagerRole(actor?.roleCode) &&
    empDeptId > 0 &&
    empDeptId === Number(actor?.departmentId ?? 0);
  const isReviewer = isAssignedReviewer || isDeptManager;
  const isFrozen =
    status === 'LOCKED' || status === 'COMPLETED' || status === 'CANCELLED';

  const isTargetEditableStage = TARGET_EDITABLE_ASSIGNMENT_STATUSES.includes(status);
  const canEditTargetFields =
    isTargetEditableStage && !isAssignee && (isHrOrAdmin || isReviewer);
  const canUpdateAssignedTargets =
    isTargetEditableStage && isHrOrAdmin && !isAssignee;
  const canEditEmployeeFields =
    isAssignee && EMPLOYEE_TASK_EDITABLE_STATUSES.includes(status);
  const canEditReviewerFields = !isFrozen && isReviewer;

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
    canSaveTask:
      canEditTargetFields || canEditEmployeeFields || canEditReviewerFields,
    canAcknowledge: isAssignee && status === 'ASSIGNED',
    canSubmitForReview:
      isAssignee &&
      (status === 'ASSIGNED' ||
        status === 'ACKNOWLEDGED' ||
        status === 'IN_PROGRESS'),
    canMarkReviewed:
      status === 'SUBMITTED' &&
      (isReviewer || (isHrOrAdmin && !isAssignee && reviewerId === null)),
    canReopenToInProgress:
      (status === 'SUBMITTED' || status === 'REVIEWED') &&
      (isReviewer || (isHrOrAdmin && !isAssignee)),
    canLockGoals: isHrOrAdmin && LOCKABLE_ASSIGNMENT_STATUSES.includes(status),
    canMarkCompleted:
      isHrOrAdmin && COMPLETABLE_ASSIGNMENT_STATUSES.includes(status),
    canCancel: isHrOrAdmin && !isFrozen,
    canDelete: isHrOrAdmin && status !== 'COMPLETED' && status !== 'LOCKED',
  };
}

export function assertTaskPayloadAllowed(
  perms: KraAssignmentPermissions,
  assignmentCode: string,
  status: string,
  payload: Record<string, any>,
): void {
  const hasEmployeeFields =
    payload?.progressPercent !== undefined ||
    payload?.status !== undefined ||
    payload?.selfRating !== undefined ||
    payload?.selfComments !== undefined;
  const hasTargetFields =
    payload?.kpiMetric !== undefined || payload?.targetValue !== undefined;
  const hasReviewerFields =
    payload?.managerRating !== undefined ||
    payload?.managerComments !== undefined;

  if (!hasEmployeeFields && !hasTargetFields && !hasReviewerFields) {
    throw new BadRequestException('No updatable KRA goal fields were provided');
  }

  if (hasEmployeeFields && !perms.canEditEmployeeFields) {
    if (perms.isAssignee) {
      throw new ConflictException(
        `Employee progress fields cannot be edited while assignment ${assignmentCode} is ${status}`,
      );
    }
    throw new ForbiddenException(
      'Only the assigned employee can update progress, status, or achievements',
    );
  }

  if (hasTargetFields && !perms.canEditTargetFields) {
    if (!perms.isAssignee && (perms.isHrOrAdmin || perms.isAssignedReviewer || perms.isDeptManager)) {
      throw new ConflictException(
        `KPI/Metric and Specific Target cannot be updated while assignment ${assignmentCode} is ${status}`,
      );
    }
    throw new ForbiddenException(
      'You do not have permission to update KPI/Metric or Specific Target on this assignment',
    );
  }

  if (hasReviewerFields && !perms.canEditReviewerFields) {
    if (perms.isFrozen) {
      throw new ConflictException(
        `Reviewer feedback cannot be edited while assignment ${assignmentCode} is ${status}`,
      );
    }
    throw new ForbiddenException(
      'Only the assigned reviewer or department manager can update check-in score or manager feedback',
    );
  }
}

export function assertAssignmentStatusChangeAllowed(
  perms: KraAssignmentPermissions,
  assignmentCode: string,
  currentStatus: AssignmentStatus,
  nextStatus: AssignmentStatus,
  payload: {
    employeeRemarks?: string;
    managerRemarks?: string;
    hrRemarks?: string;
  },
): void {
  const allowedNext = ASSIGNMENT_STATUS_TRANSITIONS[currentStatus] ?? [];
  if (!allowedNext.includes(nextStatus)) {
    throw new BadRequestException(
      `Cannot transition assignment ${assignmentCode} from ${currentStatus} to ${nextStatus}`,
    );
  }

  const transitionChecks: Partial<Record<AssignmentStatus, boolean>> = {
    ACKNOWLEDGED: perms.canAcknowledge,
    SUBMITTED: perms.canSubmitForReview,
    REVIEWED: perms.canMarkReviewed,
    IN_PROGRESS: perms.canReopenToInProgress,
    LOCKED: perms.canLockGoals,
    COMPLETED: perms.canMarkCompleted,
    CANCELLED: perms.canCancel,
  };

  if (!transitionChecks[nextStatus]) {
    throw new ForbiddenException(
      `You do not have permission to move assignment ${assignmentCode} from ${currentStatus} to ${nextStatus}`,
    );
  }

  if (payload?.employeeRemarks !== undefined && !perms.isAssignee) {
    throw new ForbiddenException(
      'Only the assigned employee can update employee remarks',
    );
  }
  if (
    payload?.managerRemarks !== undefined &&
    !perms.isAssignedReviewer &&
    !perms.isDeptManager
  ) {
    throw new ForbiddenException(
      'Only the assigned reviewer or department manager can update manager remarks',
    );
  }
  if (payload?.hrRemarks !== undefined && !perms.isHrOrAdmin) {
    throw new ForbiddenException(
      'Only HR Admin or Admin can update HR remarks',
    );
  }
}

export function getEmployeeAppraisalPermissions(
  actor: PerformanceActor | undefined,
  appraisal: {
    employee_id?: number | string;
    employeeId?: number;
    reviewer_id?: number | string | null;
    reviewerId?: number | null;
    employee_department_id?: number | string | null;
    employeeDepartmentId?: number | null;
    include_self_review?: boolean;
    includeSelfReview?: boolean;
    include_manager_review?: boolean;
    includeManagerReview?: boolean;
    include_hr_review?: boolean;
    includeHrReview?: boolean;
    status: string;
  },
): EmployeeAppraisalPermissions {
  const status = String(appraisal.status) as EmployeeAppraisalStatus;
  const employeeId = Number(appraisal.employee_id ?? appraisal.employeeId);
  const rawReviewerId =
    appraisal.reviewer_id !== undefined
      ? appraisal.reviewer_id
      : appraisal.reviewerId;
  const reviewerId =
    rawReviewerId !== null && rawReviewerId !== undefined
      ? Number(rawReviewerId)
      : null;
  const empDeptId = Number(
    appraisal.employee_department_id ?? appraisal.employeeDepartmentId ?? 0,
  );
  const includeSelfReview = Boolean(
    appraisal.include_self_review ?? appraisal.includeSelfReview ?? true,
  );
  const includeManagerReview = Boolean(
    appraisal.include_manager_review ?? appraisal.includeManagerReview ?? true,
  );
  const includeHrReview = Boolean(
    appraisal.include_hr_review ?? appraisal.includeHrReview ?? true,
  );

  const actorId = Number(actor?.employeeId ?? 0);
  const isHrOrAdmin = isHrOrAdminRole(actor?.roleCode);
  const isEmployeeSelf = actorId > 0 && employeeId === actorId;
  const isAssignedReviewer =
    !isEmployeeSelf && reviewerId !== null && reviewerId === actorId;
  const isDeptManager =
    !isEmployeeSelf &&
    isDeptManagerRole(actor?.roleCode) &&
    empDeptId > 0 &&
    empDeptId === Number(actor?.departmentId ?? 0);
  const isReviewer = isAssignedReviewer || isDeptManager;

  const canEditSelfReview =
    isEmployeeSelf &&
    includeSelfReview &&
    (status === 'PENDING_SELF' || status === 'DRAFT');

  const canEditManagerReview =
    !isEmployeeSelf &&
    includeManagerReview &&
    (isReviewer || (isHrOrAdmin && reviewerId === null)) &&
    (status === 'SELF_SUBMITTED' ||
      (status === 'PENDING_SELF' && !includeSelfReview));

  const canHrApprove =
    isHrOrAdmin &&
    !isEmployeeSelf &&
    includeHrReview &&
    (status === 'MANAGER_REVIEWED' ||
      (status === 'SELF_SUBMITTED' && !includeManagerReview) ||
      (status === 'PENDING_SELF' &&
        !includeSelfReview &&
        !includeManagerReview));

  const canAcknowledge = isEmployeeSelf && status === 'HR_APPROVED';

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
