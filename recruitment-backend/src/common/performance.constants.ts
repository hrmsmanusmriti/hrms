export const TARGET_WEIGHTAGE = 100;

export const ALLOWED_TEMPLATE_STATUSES = ['ACTIVE', 'ARCHIVED'] as const;
export type KraTemplateStatus = (typeof ALLOWED_TEMPLATE_STATUSES)[number];

export const ALLOWED_ASSIGNMENT_STATUSES = [
  'DRAFT',
  'ASSIGNED',
  'ACKNOWLEDGED',
  'IN_PROGRESS',
  'SUBMITTED',
  'REVIEWED',
  'COMPLETED',
  'LOCKED',
  'CANCELLED',
] as const;
export type AssignmentStatus = (typeof ALLOWED_ASSIGNMENT_STATUSES)[number];

export const ALLOWED_TASK_STATUSES = [
  'PENDING',
  'IN_PROGRESS',
  'COMPLETED',
] as const;
export type TaskStatus = (typeof ALLOWED_TASK_STATUSES)[number];

export const ASSIGNMENT_STATUS_TRANSITIONS: Record<
  AssignmentStatus,
  readonly AssignmentStatus[]
> = {
  DRAFT: ['ASSIGNED', 'CANCELLED'],
  ASSIGNED: ['ACKNOWLEDGED', 'IN_PROGRESS', 'SUBMITTED', 'COMPLETED', 'LOCKED', 'CANCELLED'],
  ACKNOWLEDGED: ['IN_PROGRESS', 'SUBMITTED', 'COMPLETED', 'LOCKED', 'CANCELLED'],
  IN_PROGRESS: ['SUBMITTED', 'COMPLETED', 'LOCKED', 'CANCELLED'],
  SUBMITTED: ['IN_PROGRESS', 'REVIEWED', 'COMPLETED', 'LOCKED', 'CANCELLED'],
  REVIEWED: ['COMPLETED', 'IN_PROGRESS', 'LOCKED', 'CANCELLED'],
  LOCKED: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
};

export const ALLOWED_CYCLE_STATUSES = [
  'DRAFT',
  'ACTIVE',
  'CLOSED',
  'CANCELLED',
] as const;
export type AppraisalCycleStatus = (typeof ALLOWED_CYCLE_STATUSES)[number];

export const ALLOWED_MISSING_KRA_FALLBACKS = [
  'COMPETENCY_ONLY',
  'BLOCK_IF_MISSING',
] as const;
export type MissingKraFallback = (typeof ALLOWED_MISSING_KRA_FALLBACKS)[number];

export const ALLOWED_APPRAISAL_STATUSES = [
  'DRAFT',
  'PENDING_SELF',
  'SELF_SUBMITTED',
  'MANAGER_REVIEWED',
  'HR_APPROVED',
  'COMPLETED',
] as const;
export type EmployeeAppraisalStatus =
  (typeof ALLOWED_APPRAISAL_STATUSES)[number];

export const ALLOWED_QUESTION_TARGET_ROLES = [
  'EMPLOYEE',
  'MANAGER',
  'BOTH',
] as const;
export type QuestionTargetRole =
  (typeof ALLOWED_QUESTION_TARGET_ROLES)[number];

export interface PredefinedKraSeedItem {
  itemCode: string;
  title: string;
  description: string;
  kpiMetric: string;
  weightage: number;
}

export interface PredefinedTemplateSeed {
  templateCode: string;
  name: string;
  role: string;
  department: string;
  description: string;
  kras: PredefinedKraSeedItem[];
}

export const PREDEFINED_KRA_TEMPLATES: PredefinedTemplateSeed[] = [
  {
    templateCode: 'tpl_software_developer',
    name: 'Software Developer Template',
    role: 'Full-Stack Software Engineer',
    department: 'Engineering',
    description:
      'Standard performance expectations for software engineers across product delivery and engineering quality.',
    kras: [
      {
        itemCode: 'kra_feature_development',
        title: 'Feature Development',
        description:
          'Design, build and ship assigned product features on schedule and to specification.',
        kpiMetric: 'On-time feature delivery >= 90%',
        weightage: 30,
      },
      {
        itemCode: 'kra_code_quality',
        title: 'Code Quality',
        description:
          'Maintain clean, readable, well-reviewed and adequately tested code.',
        kpiMetric: 'Test coverage >= 80% & low PR rework',
        weightage: 20,
      },
      {
        itemCode: 'kra_bug_fixing',
        title: 'Bug Fixing',
        description:
          'Diagnose and resolve defects within the agreed turnaround time.',
        kpiMetric: 'SLA resolution >= 95%',
        weightage: 15,
      },
      {
        itemCode: 'kra_project_delivery',
        title: 'Project Delivery',
        description:
          'Meet sprint commitments, milestones and release dates for assigned work.',
        kpiMetric: 'Sprint commitment completion >= 90%',
        weightage: 20,
      },
      {
        itemCode: 'kra_teamwork_collaboration',
        title: 'Teamwork and Collaboration',
        description:
          'Collaborate with peers, reviewers and cross-functional teams to unblock work.',
        kpiMetric: 'Peer & review turnaround < 24h',
        weightage: 15,
      },
    ],
  },
  {
    templateCode: 'tpl_manager',
    name: 'Manager Template',
    role: 'Engineering Manager',
    department: 'Management',
    description:
      'Performance expectations for people managers covering team output, delivery and leadership.',
    kras: [
      {
        itemCode: 'kra_team_productivity',
        title: 'Team Productivity',
        description:
          'Drive team output, utilisation and focus against agreed business goals.',
        kpiMetric: 'Team velocity & goal attainment >= 85%',
        weightage: 25,
      },
      {
        itemCode: 'kra_manager_project_delivery',
        title: 'Project Delivery',
        description:
          'Ensure projects are delivered within scope, timeline and quality standards.',
        kpiMetric: 'Milestone adherence >= 90%',
        weightage: 25,
      },
      {
        itemCode: 'kra_leadership_decision_making',
        title: 'Leadership and Decision Making',
        description:
          'Guide the team with timely, well-reasoned decisions and clear direction.',
        kpiMetric: 'Unblocked escalations within 48h',
        weightage: 20,
      },
      {
        itemCode: 'kra_employee_development',
        title: 'Employee Development',
        description:
          'Coach, mentor and support the growth and readiness of team members.',
        kpiMetric: 'Monthly 1:1 & growth check-ins 100%',
        weightage: 15,
      },
      {
        itemCode: 'kra_manager_team_collaboration',
        title: 'Team Collaboration',
        description:
          'Foster collaboration, knowledge sharing and healthy team engagement.',
        kpiMetric: 'Cross-team stakeholder alignment',
        weightage: 15,
      },
    ],
  },
  {
    templateCode: 'tpl_hr_executive',
    name: 'HR Executive Template',
    role: 'HR Executive',
    department: 'Human Resources',
    description:
      'Core HR operations, recruitment and employee experience expectations for HR executives.',
    kras: [
      {
        itemCode: 'kra_recruitment_onboarding',
        title: 'Recruitment and Onboarding',
        description:
          'Close open positions within target timelines and complete onboarding smoothly.',
        kpiMetric: 'Time-to-fill within SLA & 100% Day-1 readiness',
        weightage: 25,
      },
      {
        itemCode: 'kra_employee_engagement',
        title: 'Employee Engagement',
        description:
          'Plan and drive engagement initiatives and track participation.',
        kpiMetric: 'Quarterly engagement participation >= 80%',
        weightage: 20,
      },
      {
        itemCode: 'kra_hr_operations_documentation',
        title: 'HR Operations and Documentation',
        description:
          'Maintain accurate HR records, letters and process documentation.',
        kpiMetric: '100% audit compliance',
        weightage: 20,
      },
      {
        itemCode: 'kra_attendance_leave_management',
        title: 'Attendance and Leave Management',
        description:
          'Track attendance and leave accurately and ensure policy compliance.',
        kpiMetric: 'Monthly payroll cutoff accuracy 100%',
        weightage: 15,
      },
      {
        itemCode: 'kra_employee_support_communication',
        title: 'Employee Support and Communication',
        description:
          'Respond to employee queries and communicate HR updates clearly.',
        kpiMetric: 'Query resolution within 24h',
        weightage: 20,
      },
    ],
  },
  {
    templateCode: 'tpl_general_employee',
    name: 'General Employee Template',
    role: 'All Roles',
    department: 'General',
    description:
      'A simple, department-agnostic template for evaluating everyday employee performance.',
    kras: [
      {
        itemCode: 'kra_general_attendance',
        title: 'Attendance and Punctuality',
        description:
          'Maintain consistent attendance, punctuality and availability during working hours.',
        kpiMetric: 'Attendance adherence >= 95%',
        weightage: 25,
      },
      {
        itemCode: 'kra_general_teamwork',
        title: 'Teamwork',
        description:
          'Support colleagues, share knowledge and contribute to shared team goals.',
        kpiMetric: 'Active team contribution & peer feedback',
        weightage: 25,
      },
      {
        itemCode: 'kra_general_communication',
        title: 'Communication',
        description:
          'Communicate clearly, professionally and promptly with stakeholders.',
        kpiMetric: 'Timely status updates & documentation',
        weightage: 20,
      },
      {
        itemCode: 'kra_general_productivity',
        title: 'Productivity',
        description:
          'Complete assigned tasks efficiently and consistently meet quality standards.',
        kpiMetric: 'Task completion >= 90%',
        weightage: 30,
      },
    ],
  },
];

export const DEFAULT_RATING_SCALES = [
  {
    scaleCode: 'SCALE_1_TO_5',
    name: 'Standard 1-5 Scale',
    minValue: 1,
    maxValue: 5,
    isDefault: true,
    labels: [
      { value: 1, label: 'Unsatisfactory' },
      { value: 2, label: 'Needs Improvement' },
      { value: 3, label: 'Meets Expectations' },
      { value: 4, label: 'Exceeds Expectations' },
      { value: 5, label: 'Exceptional' },
    ],
  },
  {
    scaleCode: 'SCALE_1_TO_10',
    name: 'Extended 1-10 Scale',
    minValue: 1,
    maxValue: 10,
    isDefault: false,
    labels: [
      { value: 2, label: 'Unsatisfactory' },
      { value: 4, label: 'Needs Improvement' },
      { value: 6, label: 'Meets Expectations' },
      { value: 8, label: 'Exceeds Expectations' },
      { value: 10, label: 'Exceptional' },
    ],
  },
];

export const DEFAULT_APPRAISAL_TEMPLATE = {
  templateCode: 'APP-TPL-DEFAULT',
  name: 'Annual Performance Review',
  description:
    'Standard structured evaluation combining assigned KRA goals (70%) with core behavioral competencies (30%).',
  kraWeightage: 70,
  competencyWeightage: 30,
  includeSelfReview: true,
  includeManagerReview: true,
  includeHrReview: true,
  enablePeer360: false,
  approvalLevels: ['SELF', 'MANAGER', 'HR'],
  competencies: [
    {
      competencyName: 'Ownership & Accountability',
      description: 'Takes end-to-end responsibility for deliverables and outcomes.',
      weightage: 30,
    },
    {
      competencyName: 'Quality & Execution',
      description: 'Delivers thorough, accurate, and reliable work consistently.',
      weightage: 25,
    },
    {
      competencyName: 'Cross-Team Communication',
      description: 'Communicates clearly and collaborates proactively across teams.',
      weightage: 25,
    },
    {
      competencyName: 'Problem Solving & Growth',
      description: 'Identifies root causes, adapts quickly, and continuously learns.',
      weightage: 20,
    },
  ],
  questions: [
    {
      questionText: 'What were your biggest achievements and impact during this review period?',
      targetRole: 'EMPLOYEE' as QuestionTargetRole,
      isMandatory: true,
    },
    {
      questionText: 'What skills, tools, or support would help you grow in the next cycle?',
      targetRole: 'BOTH' as QuestionTargetRole,
      isMandatory: false,
    },
  ],
};

export function roundWeightage(value: number): number {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function resolveRatingBand(score: number, scaleMax: number): string {
  const ratio = scaleMax > 0 ? score / scaleMax : 0;
  if (ratio >= 0.9) return 'Exceptional';
  if (ratio >= 0.78) return 'Exceeds Expectations';
  if (ratio >= 0.6) return 'Meets Expectations';
  if (ratio >= 0.42) return 'Needs Improvement';
  return 'Unsatisfactory';
}
