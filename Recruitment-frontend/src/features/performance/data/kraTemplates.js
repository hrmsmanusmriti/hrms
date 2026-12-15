// KRA template data, seed content and localStorage persistence.
// Frontend-only: no API calls are made from this module.

export const KRA_STORAGE_KEY = "hrms_kra_templates_v1";
export const TARGET_WEIGHTAGE = 100;

// The four predefined templates cannot be deleted by HR.
export const PREDEFINED_TEMPLATES = [
  {
    id: "tpl_software_developer",
    name: "Software Developer Template",
    department: "Engineering",
    description:
      "Standard performance expectations for software engineers across product delivery and engineering quality.",
    predefined: true,
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
    kras: [
      {
        id: "kra_feature_development",
        title: "Feature Development",
        description:
          "Design, build and ship assigned product features on schedule and to specification.",
        weightage: 30,
      },
      {
        id: "kra_code_quality",
        title: "Code Quality",
        description:
          "Maintain clean, readable, well-reviewed and adequately tested code.",
        weightage: 20,
      },
      {
        id: "kra_bug_fixing",
        title: "Bug Fixing",
        description:
          "Diagnose and resolve defects within the agreed turnaround time.",
        weightage: 15,
      },
      {
        id: "kra_project_delivery",
        title: "Project Delivery",
        description:
          "Meet sprint commitments, milestones and release dates for assigned work.",
        weightage: 20,
      },
      {
        id: "kra_teamwork_collaboration",
        title: "Teamwork and Collaboration",
        description:
          "Collaborate with peers, reviewers and cross-functional teams to unblock work.",
        weightage: 15,
      },
    ],
  },
  {
    id: "tpl_manager",
    name: "Manager Template",
    department: "Management",
    description:
      "Performance expectations for people managers covering team output, delivery and leadership.",
    predefined: true,
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
    kras: [
      {
        id: "kra_team_productivity",
        title: "Team Productivity",
        description:
          "Drive team output, utilisation and focus against agreed business goals.",
        weightage: 25,
      },
      {
        id: "kra_manager_project_delivery",
        title: "Project Delivery",
        description:
          "Ensure projects are delivered within scope, timeline and quality standards.",
        weightage: 25,
      },
      {
        id: "kra_leadership_decision_making",
        title: "Leadership and Decision Making",
        description:
          "Guide the team with timely, well-reasoned decisions and clear direction.",
        weightage: 20,
      },
      {
        id: "kra_employee_development",
        title: "Employee Development",
        description:
          "Coach, mentor and support the growth and readiness of team members.",
        weightage: 15,
      },
      {
        id: "kra_manager_team_collaboration",
        title: "Team Collaboration",
        description:
          "Foster collaboration, knowledge sharing and healthy team engagement.",
        weightage: 15,
      },
    ],
  },
  {
    id: "tpl_hr_executive",
    name: "HR Executive Template",
    department: "Human Resources",
    description:
      "Core HR operations, recruitment and employee experience expectations for HR executives.",
    predefined: true,
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
    kras: [
      {
        id: "kra_recruitment_onboarding",
        title: "Recruitment and Onboarding",
        description:
          "Close open positions within target timelines and complete onboarding smoothly.",
        weightage: 25,
      },
      {
        id: "kra_employee_engagement",
        title: "Employee Engagement",
        description:
          "Plan and drive engagement initiatives and track participation.",
        weightage: 20,
      },
      {
        id: "kra_hr_operations_documentation",
        title: "HR Operations and Documentation",
        description:
          "Maintain accurate HR records, letters and process documentation.",
        weightage: 20,
      },
      {
        id: "kra_attendance_leave_management",
        title: "Attendance and Leave Management",
        description:
          "Track attendance and leave accurately and ensure policy compliance.",
        weightage: 15,
      },
      {
        id: "kra_employee_support_communication",
        title: "Employee Support and Communication",
        description:
          "Respond to employee queries and communicate HR updates clearly.",
        weightage: 20,
      },
    ],
  },
  {
    id: "tpl_general_employee",
    name: "General Employee Template",
    department: "General",
    description:
      "A simple, department-agnostic template for evaluating everyday employee performance.",
    predefined: true,
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
    kras: [
      {
        id: "kra_general_attendance",
        title: "Attendance and Punctuality",
        description:
          "Maintain consistent attendance, punctuality and availability during working hours.",
        weightage: 25,
      },
      {
        id: "kra_general_teamwork",
        title: "Teamwork",
        description:
          "Support colleagues, share knowledge and contribute to shared team goals.",
        weightage: 25,
      },
      {
        id: "kra_general_communication",
        title: "Communication",
        description:
          "Communicate clearly, professionally and promptly with stakeholders.",
        weightage: 20,
      },
      {
        id: "kra_general_productivity",
        title: "Productivity",
        description:
          "Complete assigned tasks efficiently and consistently meet quality standards.",
        weightage: 30,
      },
    ],
  },
];

export function cloneTemplates(templates) {
  return templates.map((template) => ({
    ...template,
    kras: template.kras.map((kra) => ({ ...kra })),
  }));
}

export function createId(prefix) {
  return `${prefix}_${Date.now().toString(36)}${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}

export function roundWeightage(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function getTotalWeightage(kras = []) {
  return roundWeightage(
    kras.reduce((sum, kra) => sum + (Number(kra.weightage) || 0), 0),
  );
}

export function isWeightageValid(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 && number <= 100;
}

export function formatWeightage(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "0%";
  return `${Number.isInteger(number) ? number : number.toFixed(2)}%`;
}

export function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function sanitizeTemplate(template, index) {
  const predefined =
    Boolean(template.predefined) ||
    PREDEFINED_TEMPLATES.some((preset) => preset.id === template.id);

  return {
    id:
      typeof template.id === "string" && template.id
        ? template.id
        : `tpl_restored_${index}`,
    name: typeof template.name === "string" ? template.name : "Untitled Template",
    department:
      typeof template.department === "string" ? template.department : "General",
    description:
      typeof template.description === "string" ? template.description : "",
    predefined,
    createdAt: template.createdAt || "2026-01-01",
    updatedAt: template.updatedAt || template.createdAt || "2026-01-01",
    kras: (Array.isArray(template.kras) ? template.kras : [])
      .filter((kra) => kra && typeof kra === "object")
      .map((kra, kraIndex) => ({
        id: kra.id || `kra_restored_${index}_${kraIndex}`,
        title: typeof kra.title === "string" ? kra.title : "",
        description: typeof kra.description === "string" ? kra.description : "",
        weightage: Number(kra.weightage) || 0,
      })),
  };
}

// Predefined templates always exist, even if localStorage is stale or cleared.
function ensurePredefinedTemplates(templates) {
  const existingIds = new Set(templates.map((template) => template.id));
  const missing = PREDEFINED_TEMPLATES.filter(
    (preset) => !existingIds.has(preset.id),
  );

  return missing.length > 0
    ? [...templates, ...cloneTemplates(missing)]
    : templates;
}

export function loadTemplates() {
  const fallback = cloneTemplates(PREDEFINED_TEMPLATES);

  try {
    const raw = localStorage.getItem(KRA_STORAGE_KEY);
    if (!raw) return fallback;

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return fallback;

    const sanitized = parsed
      .filter((template) => template && typeof template === "object")
      .map(sanitizeTemplate);

    return ensurePredefinedTemplates(sanitized);
  } catch {
    return fallback;
  }
}

export function saveTemplates(templates) {
  try {
    localStorage.setItem(KRA_STORAGE_KEY, JSON.stringify(templates));
    return true;
  } catch {
    return false;
  }
}

export function getDepartments(templates) {
  return [...new Set(templates.map((template) => template.department))]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
}
