import { BadRequestException } from '@nestjs/common';

export function parseStrictIsoDate(raw: string, fieldName: string): string {
  const trimmed = raw?.trim();
  if (!trimmed || !/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    throw new BadRequestException(`${fieldName} must be in YYYY-MM-DD format`);
  }
  const parsed = new Date(`${trimmed}T00:00:00.000Z`);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== trimmed
  ) {
    throw new BadRequestException(`${fieldName} is not a valid calendar date`);
  }
  return trimmed;
}

// Requisitions (manpower_requisitions)
export const ALLOWED_EXPERIENCE_LEVELS = [
  'INTERN',
  'ENTRY',
  'MID',
  'SENIOR',
] as const;
export type ExperienceLevel = (typeof ALLOWED_EXPERIENCE_LEVELS)[number];

export const ALLOWED_REQUISITION_TYPES = [
  'NEW_POSITION',
  'REPLACEMENT',
  'FRESHER_INTAKE',
  'INTERN_TO_FTE',
] as const;
export type RequisitionType = (typeof ALLOWED_REQUISITION_TYPES)[number];

export const ALLOWED_REQUISITION_STATUSES = [
  'PENDING_HR_APPROVAL',
  'PENDING_ADMIN_APPROVAL',
  'APPROVED',
  'DECLINED',
] as const;
export type RequisitionStatus = (typeof ALLOWED_REQUISITION_STATUSES)[number];

export const ALLOWED_EMPLOYMENT_TYPES = [
  'FULL_TIME',
  'INTERNSHIP',
  'CONTRACT',
  'INTERN_TO_FTE',
] as const;
export type EmploymentType = (typeof ALLOWED_EMPLOYMENT_TYPES)[number];

export const ALLOWED_WORK_MODES = ['ON_SITE', 'HYBRID', 'REMOTE'] as const;
export type WorkMode = (typeof ALLOWED_WORK_MODES)[number];

export const ALLOWED_PRIORITIES = [
  'LOW',
  'MEDIUM',
  'HIGH',
  'CRITICAL',
] as const;
export type PriorityLevel = (typeof ALLOWED_PRIORITIES)[number];

// Job Openings (job_openings)
export const ALLOWED_JOB_STATUSES = [
  'DRAFT',
  'OPEN',
  'ON_HOLD',
  'EXPIRY_PENDING_HR',
  'CLOSED',
  'ARCHIVED',
] as const;
export type JobOpeningStatus = (typeof ALLOWED_JOB_STATUSES)[number];

export const CONFIGURABLE_APPLICATION_FIELDS = [
  'phone',
  'currentCity',
  'highestQualification',
  'branch',
  'collegeName',
  'graduationYear',
  'tenthPercentage',
  'twelfthOrDiplomaPercentage',
  'cgpa',
  'activeBacklogs',
  'skills',
  'totalExperienceYears',
  'currentCompany',
  'currentCtc',
  'expectedCtc',
  'noticePeriodDays',
  'linkedinUrl',
  'githubUrl',
] as const;
export type ConfigurableApplicationField =
  (typeof CONFIGURABLE_APPLICATION_FIELDS)[number];

export const ALLOWED_FIELD_REQUIREMENTS = [
  'REQUIRED',
  'OPTIONAL',
  'HIDDEN',
] as const;
export type FieldRequirement = (typeof ALLOWED_FIELD_REQUIREMENTS)[number];

export type ApplicationFormConfig = Record<
  ConfigurableApplicationField,
  FieldRequirement
>;

export const DEFAULT_FORM_CONFIG_BY_LEVEL: Record<
  ExperienceLevel,
  ApplicationFormConfig
> = {
  INTERN: {
    phone: 'REQUIRED',
    currentCity: 'REQUIRED',
    highestQualification: 'REQUIRED',
    branch: 'REQUIRED',
    collegeName: 'REQUIRED',
    graduationYear: 'REQUIRED',
    tenthPercentage: 'REQUIRED',
    twelfthOrDiplomaPercentage: 'REQUIRED',
    cgpa: 'REQUIRED',
    activeBacklogs: 'REQUIRED',
    skills: 'REQUIRED',
    totalExperienceYears: 'HIDDEN',
    currentCompany: 'HIDDEN',
    currentCtc: 'HIDDEN',
    expectedCtc: 'OPTIONAL',
    noticePeriodDays: 'HIDDEN',
    linkedinUrl: 'OPTIONAL',
    githubUrl: 'OPTIONAL',
  },
  ENTRY: {
    phone: 'REQUIRED',
    currentCity: 'REQUIRED',
    highestQualification: 'REQUIRED',
    branch: 'REQUIRED',
    collegeName: 'REQUIRED',
    graduationYear: 'REQUIRED',
    tenthPercentage: 'REQUIRED',
    twelfthOrDiplomaPercentage: 'REQUIRED',
    cgpa: 'REQUIRED',
    activeBacklogs: 'REQUIRED',
    skills: 'REQUIRED',
    totalExperienceYears: 'OPTIONAL',
    currentCompany: 'HIDDEN',
    currentCtc: 'HIDDEN',
    expectedCtc: 'OPTIONAL',
    noticePeriodDays: 'HIDDEN',
    linkedinUrl: 'OPTIONAL',
    githubUrl: 'OPTIONAL',
  },
  MID: {
    phone: 'REQUIRED',
    currentCity: 'REQUIRED',
    highestQualification: 'REQUIRED',
    branch: 'OPTIONAL',
    collegeName: 'OPTIONAL',
    graduationYear: 'OPTIONAL',
    tenthPercentage: 'HIDDEN',
    twelfthOrDiplomaPercentage: 'HIDDEN',
    cgpa: 'HIDDEN',
    activeBacklogs: 'HIDDEN',
    skills: 'REQUIRED',
    totalExperienceYears: 'REQUIRED',
    currentCompany: 'REQUIRED',
    currentCtc: 'REQUIRED',
    expectedCtc: 'REQUIRED',
    noticePeriodDays: 'REQUIRED',
    linkedinUrl: 'OPTIONAL',
    githubUrl: 'OPTIONAL',
  },
  SENIOR: {
    phone: 'REQUIRED',
    currentCity: 'REQUIRED',
    highestQualification: 'OPTIONAL',
    branch: 'HIDDEN',
    collegeName: 'HIDDEN',
    graduationYear: 'HIDDEN',
    tenthPercentage: 'HIDDEN',
    twelfthOrDiplomaPercentage: 'HIDDEN',
    cgpa: 'HIDDEN',
    activeBacklogs: 'HIDDEN',
    skills: 'REQUIRED',
    totalExperienceYears: 'REQUIRED',
    currentCompany: 'REQUIRED',
    currentCtc: 'REQUIRED',
    expectedCtc: 'REQUIRED',
    noticePeriodDays: 'REQUIRED',
    linkedinUrl: 'REQUIRED',
    githubUrl: 'OPTIONAL',
  },
};

export function resolveApplicationFormConfig(
  experienceLevel: ExperienceLevel,
  overrides?: Record<string, unknown>,
): ApplicationFormConfig {
  const base = {
    ...(DEFAULT_FORM_CONFIG_BY_LEVEL[experienceLevel] ??
      DEFAULT_FORM_CONFIG_BY_LEVEL.ENTRY),
  };

  if (!overrides) {
    return base;
  }

  if (typeof overrides !== 'object' || Array.isArray(overrides)) {
    throw new BadRequestException(
      'applicationFormConfig must be a key-value object',
    );
  }

  for (const [key, rawVal] of Object.entries(overrides)) {
    if (
      !CONFIGURABLE_APPLICATION_FIELDS.includes(
        key as ConfigurableApplicationField,
      )
    ) {
      throw new BadRequestException(
        `Invalid field "${key}" in applicationFormConfig. Allowed fields: ${CONFIGURABLE_APPLICATION_FIELDS.join(', ')}`,
      );
    }

    const normalizedVal = String(rawVal ?? '')
      .trim()
      .toUpperCase() as FieldRequirement;

    if (!ALLOWED_FIELD_REQUIREMENTS.includes(normalizedVal)) {
      throw new BadRequestException(
        `Invalid rule "${rawVal}" for "${key}". Must be one of: ${ALLOWED_FIELD_REQUIREMENTS.join(', ')}`,
      );
    }

    base[key as ConfigurableApplicationField] = normalizedVal;
  }

  return base;
}

// Applications (job_applications)
export const ALLOWED_SOURCE_CHANNELS = [
  'CAREER_PORTAL',
  'LINKEDIN',
  'NAUKRI',
  'INDEED',
  'CAMPUS',
  'AGENCY',
] as const;
export type SourceChannel = (typeof ALLOWED_SOURCE_CHANNELS)[number];

export const ALLOWED_APPLICATION_STATUSES = [
  'APPLIED',
  'APPLICATION_SHORTLISTED',
  'INTERVIEW_ATTENDED',
  'HOLD',
  'REJECTED',
  'SELECTED',
  'ONBOARDED',
  'ARCHIVED',
] as const;
export type ApplicationStatus = (typeof ALLOWED_APPLICATION_STATUSES)[number];

export const APPLICATION_STATUS_TRANSITIONS: Record<
  ApplicationStatus,
  readonly ApplicationStatus[]
> = {
  APPLIED: ['APPLICATION_SHORTLISTED', 'HOLD', 'REJECTED', 'ARCHIVED'],
  APPLICATION_SHORTLISTED: [
    'INTERVIEW_ATTENDED',
    'HOLD',
    'REJECTED',
    'ARCHIVED',
  ],
  INTERVIEW_ATTENDED: ['SELECTED', 'HOLD', 'REJECTED', 'ARCHIVED'],
  HOLD: [
    'APPLICATION_SHORTLISTED',
    'INTERVIEW_ATTENDED',
    'SELECTED',
    'REJECTED',
    'ARCHIVED',
  ],
  SELECTED: ['ONBOARDED', 'REJECTED', 'ARCHIVED'],
  REJECTED: ['ARCHIVED'],
  ONBOARDED: ['ARCHIVED'],
  ARCHIVED: [],
};