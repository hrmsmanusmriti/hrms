import {
  getTotalWeightage,
  isWeightageValid,
  roundWeightage,
  TARGET_WEIGHTAGE,
} from "../data/kraTemplates";

/**
 * Validates the template form values.
 * Returns an errors object; every entry is a human readable message.
 */
export function validateTemplate(values, templates, editingId, roles = []) {
  const errors = { name: "", roleCode: "", total: "", kras: {} };

  const name = values.name.trim();

  if (!name) {
    errors.name = "Template name is required.";
  } else if (name.length > 80) {
    errors.name = "Template name must be 80 characters or fewer.";
  } else if (
    templates.some(
      (template) =>
        template.id !== editingId &&
        template.name.trim().toLowerCase() === name.toLowerCase(),
    )
  ) {
    errors.name = "Another template already uses this name.";
  }

  const roleCode = String(values.roleCode || "").trim();

  if (!roleCode) {
    errors.roleCode = "Role is required.";
  } else if (roleCode.length > 30) {
    errors.roleCode = "Role must be 30 characters or fewer.";
  } else if (
    roles.length > 0 &&
    !roles.some((role) => role.roleCode === roleCode)
  ) {
    errors.roleCode = "Select a valid role.";
  }

  if (values.kras.length === 0) {
    errors.total = "Add at least one KRA task to this template.";
  }

  const seenTitles = new Set();

  values.kras.forEach((kra) => {
    const kraErrors = {};
    const title = kra.title.trim();

    if (!title) {
      kraErrors.title = "KRA name is required.";
    } else if (title.length > 100) {
      kraErrors.title = "Keep the KRA name under 100 characters.";
    } else if (seenTitles.has(title.toLowerCase())) {
      kraErrors.title = "KRA names must be unique within a template.";
    } else {
      seenTitles.add(title.toLowerCase());
    }

    const rawWeightage = String(kra.weightage).trim();

    if (rawWeightage === "") {
      kraErrors.weightage = "Enter a weightage.";
    } else if (!isWeightageValid(rawWeightage)) {
      kraErrors.weightage = "Use a value above 0 and up to 100.";
    }

    errors.kras[kra.id] = kraErrors;
  });

  const total = getTotalWeightage(values.kras);

  if (values.kras.length > 0 && total !== TARGET_WEIGHTAGE) {
    const difference = roundWeightage(TARGET_WEIGHTAGE - total);

    errors.total =
      difference > 0
        ? `Total weightage is ${total}%. Add ${difference}% more to reach 100%.`
        : `Total weightage is ${total}%. Reduce it by ${Math.abs(
            difference,
          )}% to reach 100%.`;
  }

  return errors;
}

export function hasValidationErrors(errors) {
  return Boolean(
    errors.name ||
      errors.roleCode ||
      errors.total ||
      Object.values(errors.kras).some(
        (kraErrors) => Object.keys(kraErrors).length > 0,
      ),
  );
}
