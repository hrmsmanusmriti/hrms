// KRA template data, seed content and localStorage persistence.
// Frontend-only: no API calls are made from this module.

export const TARGET_WEIGHTAGE = 100;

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

export function getDepartments(templates) {
  return [...new Set(templates.map((template) => template.department))]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
}