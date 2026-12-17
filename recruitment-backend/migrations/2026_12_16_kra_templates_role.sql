-- Migration: replace department association with role_code for KRA templates
-- and KRA assignments.
--
-- This migration is idempotent and preserves all existing data. Legacy
-- department columns are kept (and made nullable) so historical values are
-- not destroyed. New writes use role_code / role_code_snapshot.

ALTER TABLE public.kra_templates
    ADD COLUMN IF NOT EXISTS role_code VARCHAR(30);

ALTER TABLE public.kra_templates
    ALTER COLUMN department DROP NOT NULL;

UPDATE public.kra_templates
SET role_code = CASE
    WHEN template_code = 'tpl_manager' THEN 'DEPT_MANAGER'
    WHEN template_code = 'tpl_hr_executive' THEN 'HR_ADMIN'
    WHEN template_code IN ('tpl_software_developer', 'tpl_general_employee') THEN 'EMPLOYEE'
    WHEN LOWER(TRIM(COALESCE(department, ''))) IN ('management', 'managers') THEN 'DEPT_MANAGER'
    WHEN LOWER(TRIM(COALESCE(department, ''))) IN ('human resources', 'hr') THEN 'HR_ADMIN'
    ELSE 'EMPLOYEE'
END
WHERE role_code IS NULL;

ALTER TABLE public.kra_templates
    ALTER COLUMN role_code SET NOT NULL;

UPDATE public.kra_templates
SET description = REPLACE(description, 'department-agnostic', 'role-agnostic')
WHERE template_code = 'tpl_general_employee'
  AND description LIKE '%department-agnostic%';

CREATE INDEX IF NOT EXISTS idx_kra_templates_role_code
    ON public.kra_templates (role_code);

ALTER TABLE public.kra_assignments
    ADD COLUMN IF NOT EXISTS role_code_snapshot VARCHAR(30);

ALTER TABLE public.kra_assignments
    ALTER COLUMN department_snapshot DROP NOT NULL;

UPDATE public.kra_assignments ka
SET role_code_snapshot = COALESCE(
    (SELECT kt.role_code FROM public.kra_templates kt WHERE kt.id = ka.template_id),
    (SELECT e.role_code FROM public.employees e WHERE e.id = ka.employee_id),
    'EMPLOYEE'
)
WHERE ka.role_code_snapshot IS NULL;

ALTER TABLE public.kra_assignments
    ALTER COLUMN role_code_snapshot SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_kra_assignments_role_status
    ON public.kra_assignments (role_code_snapshot, status);
