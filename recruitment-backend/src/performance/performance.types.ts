import { PerformanceActor } from './performance.permissions';

export type { PerformanceActor };

export interface SaveKraItemPayload {
  title: string;
  role?: string;
  designationId?: number | null;
  department?: string;
  description?: string;
  kpiMetric: string;
  defaultWeightage: number;
  status?: string;
}

export interface KraItemInput {
  kraItemId?: number;
  itemCode?: string;
  title?: string;
  description?: string;
  kpiMetric?: string;
  weightage: number;
}

export interface SaveTemplatePayload {
  name: string;
  role?: string;
  designationId?: number | null;
  department?: string;
  departmentId?: number | null;
  status?: string;
  description?: string;
  kras: KraItemInput[];
}

export interface CustomAssignmentTaskInput {
  title: string;
  description?: string;
  kpiMetric?: string;
  targetValue?: string;
  weightage: number;
}

export interface CreateAssignmentPayload {
  templateId: number;
  employeeId?: number;
  employeeIds?: number[];
  reviewerEmployeeId?: number | null;
  reviewCycle: string;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  hrRemarks?: string;
  customTasks?: CustomAssignmentTaskInput[];
}

export interface UpdateTaskProgressPayload {
  progressPercent?: number;
  status?: string;
  kpiMetric?: string | null;
  targetValue?: string | null;
  selfRating?: number | null;
  selfComments?: string | null;
  managerRating?: number | null;
  managerComments?: string | null;
}

export interface UpdateAssignmentTargetsPayload {
  tasks: Array<{
    taskId: number;
    kpiMetric?: string | null;
    targetValue?: string | null;
  }>;
  reason?: string;
}

export interface UpdateAssignmentStatusPayload {
  status: string;
  employeeRemarks?: string;
  managerRemarks?: string;
  hrRemarks?: string;
}

export interface UpdateAssignmentPayload {
  reviewerEmployeeId?: number | null;
  reviewCycle?: string;
  periodStart?: string;
  periodEnd?: string;
  dueDate?: string;
  hrRemarks?: string | null;
}

export interface SaveAppraisalTemplatePayload {
  name: string;
  description?: string;
  ratingScaleId?: number;
  kraWeightage: number;
  competencyWeightage: number;
  includeSelfReview?: boolean;
  includeManagerReview?: boolean;
  includeHrReview?: boolean;
  approvalLevels?: string[];
  isActive?: boolean;
  competencies: Array<{
    competencyName: string;
    description?: string;
    weightage: number;
  }>;
}

export interface CreateAppraisalCyclePayload {
  cycleName: string;
  appraisalTemplateId: number;
  kraPeriodStart: string;
  kraPeriodEnd: string;
  selfReviewDeadline: string;
  managerReviewDeadline: string;
  hrCalibrationDeadline: string;
  missingKraFallback?: string;
  launchNow?: boolean;
  employeeIds?: number[];
}

export interface UpdateAppraisalCyclePayload {
  cycleName?: string;
  appraisalTemplateId?: number;
  kraPeriodStart?: string;
  kraPeriodEnd?: string;
  selfReviewDeadline?: string;
  managerReviewDeadline?: string;
  hrCalibrationDeadline?: string;
  missingKraFallback?: string;
}

export interface LaunchCyclePayload {
  employeeIds?: number[];
  applyToAll?: boolean;
}

export interface SubmitReviewPayload {
  submit?: boolean;
  remarks?: string;
  ratingItems?: Array<{
    id: number;
    actualAchievement?: string | null;
    rating?: number | null;
    comments?: string | null;
  }>;
}

export interface HrApproveAppraisalPayload {
  hrRemarks?: string;
  finalScoreOverride?: number | null;
  completeImmediately?: boolean;
}

export interface AssignAppraisalReviewerPayload {
  reviewerId: number | null;
}
