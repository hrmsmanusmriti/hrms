export const TARGET_WEIGHTAGE = 100;

// Canonical role codes come from the employees.role_code model. They are kept
// here only as a validation/fallback set; the role directory exposed to the UI
// is derived from the employees table so role options are never hardcoded in
// the frontend.
export const SYSTEM_ROLE_CODES = [
  'ADMIN',
  'HR_ADMIN',
  'DEPT_MANAGER',
  'INTERVIEWER',
  'EMPLOYEE',
] as const;
export type SystemRoleCode = (typeof SYSTEM_ROLE_CODES)[number];

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Admin',
  HR_ADMIN: 'HR Admin',
  DEPT_MANAGER: 'Department Manager',
  INTERVIEWER: 'Interviewer',
  EMPLOYEE: 'Employee',
};

export function formatRoleLabel(roleCode: string | null | undefined): string {
  const normalized = String(roleCode ?? '')
    .trim()
    .toUpperCase();
  if (!normalized) {
    return '';
  }
  if (ROLE_LABELS[normalized]) {
    return ROLE_LABELS[normalized];
  }
  return normalized
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
    .join(' ');
}

export const ALLOWED_ASSIGNMENT_STATUSES = [
  'ASSIGNED',
  'IN_PROGRESS',
  'SUBMITTED',
  'REVIEWED',
  'COMPLETED',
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
  ASSIGNED: ['IN_PROGRESS', 'SUBMITTED', 'COMPLETED', 'CANCELLED'],
  IN_PROGRESS: ['SUBMITTED', 'COMPLETED', 'CANCELLED'],
  SUBMITTED: ['IN_PROGRESS', 'REVIEWED', 'COMPLETED', 'CANCELLED'],
  REVIEWED: ['COMPLETED', 'IN_PROGRESS', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

export interface PredefinedKraSeedItem {
  itemCode: string;
  title: string;
  description: string;
  weightage: number;
}

export interface PredefinedTemplateSeed {
  templateCode: string;
  name: string;
  roleCode: SystemRoleCode;
  description: string;
  kras: PredefinedKraSeedItem[];
}

export const PREDEFINED_KRA_TEMPLATES: PredefinedTemplateSeed[] = [
  {
    templateCode: 'tpl_software_developer',
    name: 'Software Developer Template',
    roleCode: 'EMPLOYEE',
    description:
      'Standard performance expectations for software engineers across product delivery and engineering quality.',
    kras: [
      {
        itemCode: 'kra_feature_development',
        title: 'Feature Development',
        description:
          'Design, build and ship assigned product features on schedule and to specification.',
        weightage: 30,
      },
      {
        itemCode: 'kra_code_quality',
        title: 'Code Quality',
        description:
          'Maintain clean, readable, well-reviewed and adequately tested code.',
        weightage: 20,
      },
      {
        itemCode: 'kra_bug_fixing',
        title: 'Bug Fixing',
        description:
          'Diagnose and resolve defects within the agreed turnaround time.',
        weightage: 15,
      },
      {
        itemCode: 'kra_project_delivery',
        title: 'Project Delivery',
        description:
          'Meet sprint commitments, milestones and release dates for assigned work.',
        weightage: 20,
      },
      {
        itemCode: 'kra_teamwork_collaboration',
        title: 'Teamwork and Collaboration',
        description:
          'Collaborate with peers, reviewers and cross-functional teams to unblock work.',
        weightage: 15,
      },
    ],
  },
  {
    templateCode: 'tpl_manager',
    name: 'Manager Template',
    roleCode: 'DEPT_MANAGER',
    description:
      'Performance expectations for people managers covering team output, delivery and leadership.',
    kras: [
      {
        itemCode: 'kra_team_productivity',
        title: 'Team Productivity',
        description:
          'Drive team output, utilisation and focus against agreed business goals.',
        weightage: 25,
      },
      {
        itemCode: 'kra_manager_project_delivery',
        title: 'Project Delivery',
        description:
          'Ensure projects are delivered within scope, timeline and quality standards.',
        weightage: 25,
      },
      {
        itemCode: 'kra_leadership_decision_making',
        title: 'Leadership and Decision Making',
        description:
          'Guide the team with timely, well-reasoned decisions and clear direction.',
        weightage: 20,
      },
      {
        itemCode: 'kra_employee_development',
        title: 'Employee Development',
        description:
          'Coach, mentor and support the growth and readiness of team members.',
        weightage: 15,
      },
      {
        itemCode: 'kra_manager_team_collaboration',
        title: 'Team Collaboration',
        description:
          'Foster collaboration, knowledge sharing and healthy team engagement.',
        weightage: 15,
      },
    ],
  },
  {
    templateCode: 'tpl_hr_executive',
    name: 'HR Executive Template',
    roleCode: 'HR_ADMIN',
    description:
      'Core HR operations, recruitment and employee experience expectations for HR executives.',
    kras: [
      {
        itemCode: 'kra_recruitment_onboarding',
        title: 'Recruitment and Onboarding',
        description:
          'Close open positions within target timelines and complete onboarding smoothly.',
        weightage: 25,
      },
      {
        itemCode: 'kra_employee_engagement',
        title: 'Employee Engagement',
        description:
          'Plan and drive engagement initiatives and track participation.',
        weightage: 20,
      },
      {
        itemCode: 'kra_hr_operations_documentation',
        title: 'HR Operations and Documentation',
        description:
          'Maintain accurate HR records, letters and process documentation.',
        weightage: 20,
      },
      {
        itemCode: 'kra_attendance_leave_management',
        title: 'Attendance and Leave Management',
        description:
          'Track attendance and leave accurately and ensure policy compliance.',
        weightage: 15,
      },
      {
        itemCode: 'kra_employee_support_communication',
        title: 'Employee Support and Communication',
        description:
          'Respond to employee queries and communicate HR updates clearly.',
        weightage: 20,
      },
    ],
  },
  {
    templateCode: 'tpl_general_employee',
    name: 'General Employee Template',
    roleCode: 'EMPLOYEE',
    description:
      'A simple, role-agnostic template for evaluating everyday employee performance.',
    kras: [
      {
        itemCode: 'kra_general_attendance',
        title: 'Attendance and Punctuality',
        description:
          'Maintain consistent attendance, punctuality and availability during working hours.',
        weightage: 25,
      },
      {
        itemCode: 'kra_general_teamwork',
        title: 'Teamwork',
        description:
          'Support colleagues, share knowledge and contribute to shared team goals.',
        weightage: 25,
      },
      {
        itemCode: 'kra_general_communication',
        title: 'Communication',
        description:
          'Communicate clearly, professionally and promptly with stakeholders.',
        weightage: 20,
      },
      {
        itemCode: 'kra_general_productivity',
        title: 'Productivity',
        description:
          'Complete assigned tasks efficiently and consistently meet quality standards.',
        weightage: 30,
      },
    ],
  },
];

export function roundWeightage(value: number): number {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}
