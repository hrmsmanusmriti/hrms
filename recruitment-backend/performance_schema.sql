-- Performance & Appraisal Management Schema for HRMS RM Database

CREATE TABLE IF NOT EXISTS public.rating_scales (
    id BIGSERIAL PRIMARY KEY,
    scale_code VARCHAR(40) NOT NULL UNIQUE,
    name VARCHAR(80) NOT NULL,
    min_value INTEGER NOT NULL DEFAULT 1,
    max_value INTEGER NOT NULL DEFAULT 5,
    labels JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.rating_scales (scale_code, name, min_value, max_value, labels, is_default)
VALUES
    (
        'SCALE_1_TO_5',
        'Standard 1-5 Scale',
        1,
        5,
        '[{"value":1,"label":"Unsatisfactory"},{"value":2,"label":"Needs Improvement"},{"value":3,"label":"Meets Expectations"},{"value":4,"label":"Exceeds Expectations"},{"value":5,"label":"Exceptional"}]'::jsonb,
        TRUE
    ),
    (
        'SCALE_1_TO_10',
        'Extended 1-10 Scale',
        1,
        10,
        '[{"value":2,"label":"Unsatisfactory"},{"value":4,"label":"Needs Improvement"},{"value":6,"label":"Meets Expectations"},{"value":8,"label":"Exceeds Expectations"},{"value":10,"label":"Exceptional"}]'::jsonb,
        FALSE
    )
ON CONFLICT (scale_code) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.kra_templates (
    id BIGSERIAL PRIMARY KEY,
    template_code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(80) NOT NULL,
    department VARCHAR(60) NOT NULL DEFAULT 'General',
    role_name VARCHAR(120) NOT NULL DEFAULT 'All Roles',
    department_id BIGINT REFERENCES public.departments(id),
    designation_id BIGINT REFERENCES public.designations(id),
    description VARCHAR(300),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    is_predefined BOOLEAN NOT NULL DEFAULT FALSE,
    created_by_employee_id BIGINT REFERENCES public.employees(id),
    updated_by_employee_id BIGINT REFERENCES public.employees(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.kra_templates
    ADD COLUMN IF NOT EXISTS department_id BIGINT REFERENCES public.departments(id),
    ADD COLUMN IF NOT EXISTS designation_id BIGINT REFERENCES public.designations(id),
    ADD COLUMN IF NOT EXISTS role_name VARCHAR(120) NOT NULL DEFAULT 'All Roles',
    ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE';

-- Relax legacy role_code NOT NULL if teammate ran earlier migration
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'kra_templates'
          AND column_name = 'role_code'
    ) THEN
        ALTER TABLE public.kra_templates
            ALTER COLUMN role_code DROP NOT NULL,
            ALTER COLUMN role_code SET DEFAULT 'ALL';
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_kra_templates_name_lower
    ON public.kra_templates (LOWER(TRIM(name)));

CREATE INDEX IF NOT EXISTS idx_kra_templates_department
    ON public.kra_templates (department);

CREATE INDEX IF NOT EXISTS idx_kra_templates_role
    ON public.kra_templates (role_name);

CREATE TABLE IF NOT EXISTS public.kra_items (
    id BIGSERIAL PRIMARY KEY,
    item_code VARCHAR(60) NOT NULL UNIQUE,
    title VARCHAR(100) NOT NULL,
    department VARCHAR(60) NOT NULL DEFAULT 'General',
    role_name VARCHAR(120) NOT NULL DEFAULT 'All Roles',
    designation_id BIGINT REFERENCES public.designations(id),
    description VARCHAR(240),
    kpi_metric VARCHAR(150),
    default_weightage NUMERIC(5,2),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    is_predefined BOOLEAN NOT NULL DEFAULT FALSE,
    created_by_employee_id BIGINT REFERENCES public.employees(id),
    updated_by_employee_id BIGINT REFERENCES public.employees(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT kra_items_default_weightage_check CHECK (
        default_weightage IS NULL OR (default_weightage > 0 AND default_weightage <= 100)
    ),
    CONSTRAINT kra_items_status_check CHECK (status IN ('ACTIVE', 'ARCHIVED'))
);

ALTER TABLE public.kra_items
    ADD COLUMN IF NOT EXISTS role_name VARCHAR(120) NOT NULL DEFAULT 'All Roles',
    ADD COLUMN IF NOT EXISTS designation_id BIGINT REFERENCES public.designations(id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_kra_items_title_lower
    ON public.kra_items (LOWER(TRIM(title)));

CREATE INDEX IF NOT EXISTS idx_kra_items_department_status
    ON public.kra_items (department, status);

CREATE INDEX IF NOT EXISTS idx_kra_items_role_status
    ON public.kra_items (role_name, status);

CREATE TABLE IF NOT EXISTS public.kra_template_items (
    id BIGSERIAL PRIMARY KEY,
    template_id BIGINT NOT NULL REFERENCES public.kra_templates(id) ON DELETE CASCADE,
    kra_item_id BIGINT REFERENCES public.kra_items(id) ON DELETE SET NULL,
    item_code VARCHAR(60) NOT NULL,
    title VARCHAR(100) NOT NULL,
    description VARCHAR(240),
    kpi_metric VARCHAR(150),
    weightage NUMERIC(5,2) NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT kra_template_items_weightage_check CHECK (weightage > 0 AND weightage <= 100)
);

ALTER TABLE public.kra_template_items
    ADD COLUMN IF NOT EXISTS kpi_metric VARCHAR(150),
    ADD COLUMN IF NOT EXISTS kra_item_id BIGINT REFERENCES public.kra_items(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_kra_template_items_kra_item_id
    ON public.kra_template_items (kra_item_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_kra_template_items_title_lower
    ON public.kra_template_items (template_id, LOWER(TRIM(title)));

CREATE INDEX IF NOT EXISTS idx_kra_template_items_template_order
    ON public.kra_template_items (template_id, sort_order, id);

CREATE TABLE IF NOT EXISTS public.kra_assignments (
    id BIGSERIAL PRIMARY KEY,
    assignment_code VARCHAR(40) NOT NULL UNIQUE,
    template_id BIGINT REFERENCES public.kra_templates(id) ON DELETE SET NULL,
    template_name_snapshot VARCHAR(80) NOT NULL,
    department_snapshot VARCHAR(60) NOT NULL,
    employee_id BIGINT NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
    reviewer_employee_id BIGINT REFERENCES public.employees(id),
    assigned_by_employee_id BIGINT NOT NULL REFERENCES public.employees(id),
    review_cycle VARCHAR(60) NOT NULL,
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    due_date DATE NOT NULL,
    status VARCHAR(25) NOT NULL DEFAULT 'ASSIGNED',
    overall_progress NUMERIC(5,2) NOT NULL DEFAULT 0,
    weighted_score NUMERIC(5,2),
    hr_remarks TEXT,
    manager_remarks TEXT,
    employee_remarks TEXT,
    acknowledged_at TIMESTAMPTZ,
    locked_at TIMESTAMPTZ,
    submitted_at TIMESTAMPTZ,
    reviewed_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT kra_assignments_period_check CHECK (period_end >= period_start),
    CONSTRAINT kra_assignments_progress_check CHECK (overall_progress >= 0 AND overall_progress <= 100)
);

ALTER TABLE public.kra_assignments
    ADD COLUMN IF NOT EXISTS acknowledged_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS locked_at TIMESTAMPTZ;

-- Relax legacy role_code_snapshot NOT NULL if teammate ran earlier migration
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'kra_assignments'
          AND column_name = 'role_code_snapshot'
    ) THEN
        ALTER TABLE public.kra_assignments
            ALTER COLUMN role_code_snapshot DROP NOT NULL,
            ALTER COLUMN role_code_snapshot SET DEFAULT 'EMPLOYEE';
    END IF;
END $$;

ALTER TABLE public.kra_assignments
    DROP CONSTRAINT IF EXISTS kra_assignments_status_check;

ALTER TABLE public.kra_assignments
    ADD CONSTRAINT kra_assignments_status_check CHECK (
        status IN ('DRAFT', 'ASSIGNED', 'ACKNOWLEDGED', 'IN_PROGRESS', 'SUBMITTED', 'REVIEWED', 'COMPLETED', 'LOCKED', 'CANCELLED')
    );

CREATE UNIQUE INDEX IF NOT EXISTS uq_kra_assignments_active_cycle
    ON public.kra_assignments (employee_id, template_id, LOWER(TRIM(review_cycle)))
    WHERE status <> 'CANCELLED' AND template_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_kra_assignments_employee_status
    ON public.kra_assignments (employee_id, status);

CREATE INDEX IF NOT EXISTS idx_kra_assignments_reviewer_status
    ON public.kra_assignments (reviewer_employee_id, status);

CREATE TABLE IF NOT EXISTS public.kra_assignment_tasks (
    id BIGSERIAL PRIMARY KEY,
    assignment_id BIGINT NOT NULL REFERENCES public.kra_assignments(id) ON DELETE CASCADE,
    source_kra_item_id BIGINT REFERENCES public.kra_template_items(id) ON DELETE SET NULL,
    title VARCHAR(100) NOT NULL,
    description VARCHAR(240),
    kpi_metric VARCHAR(150),
    target_value VARCHAR(240),
    weightage NUMERIC(5,2) NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 1,
    status VARCHAR(25) NOT NULL DEFAULT 'PENDING',
    progress_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
    self_rating NUMERIC(4,2),
    self_comments TEXT,
    manager_rating NUMERIC(4,2),
    manager_comments TEXT,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT kra_assignment_tasks_weightage_check CHECK (weightage > 0 AND weightage <= 100),
    CONSTRAINT kra_assignment_tasks_progress_check CHECK (progress_percent >= 0 AND progress_percent <= 100),
    CONSTRAINT kra_assignment_tasks_self_rating_check CHECK (self_rating IS NULL OR (self_rating >= 0 AND self_rating <= 10)),
    CONSTRAINT kra_assignment_tasks_manager_rating_check CHECK (manager_rating IS NULL OR (manager_rating >= 0 AND manager_rating <= 10)),
    CONSTRAINT kra_assignment_tasks_status_check CHECK (
        status IN ('PENDING', 'IN_PROGRESS', 'COMPLETED')
    )
);

ALTER TABLE public.kra_assignment_tasks
    ADD COLUMN IF NOT EXISTS kpi_metric VARCHAR(150),
    ADD COLUMN IF NOT EXISTS target_value VARCHAR(240);

CREATE INDEX IF NOT EXISTS idx_kra_assignment_tasks_assignment
    ON public.kra_assignment_tasks (assignment_id, sort_order, id);

CREATE TABLE IF NOT EXISTS public.kra_assignment_target_audit (
    id BIGSERIAL PRIMARY KEY,
    assignment_id BIGINT NOT NULL REFERENCES public.kra_assignments(id) ON DELETE CASCADE,
    task_id BIGINT REFERENCES public.kra_assignment_tasks(id) ON DELETE SET NULL,
    task_title_snapshot VARCHAR(100) NOT NULL,
    previous_kpi_metric VARCHAR(150),
    new_kpi_metric VARCHAR(150),
    previous_target_value VARCHAR(240),
    new_target_value VARCHAR(240),
    change_reason VARCHAR(300),
    changed_by_employee_id BIGINT NOT NULL REFERENCES public.employees(id),
    assignment_status_snapshot VARCHAR(25) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_kra_target_audit_assignment
    ON public.kra_assignment_target_audit (assignment_id, created_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS public.appraisal_templates (
    id BIGSERIAL PRIMARY KEY,
    template_code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    description VARCHAR(300),
    rating_scale_id BIGINT NOT NULL REFERENCES public.rating_scales(id),
    kra_weightage NUMERIC(5,2) NOT NULL,
    competency_weightage NUMERIC(5,2) NOT NULL,
    include_self_review BOOLEAN NOT NULL DEFAULT TRUE,
    include_manager_review BOOLEAN NOT NULL DEFAULT TRUE,
    include_hr_review BOOLEAN NOT NULL DEFAULT TRUE,
    enable_peer_360 BOOLEAN NOT NULL DEFAULT FALSE,
    approval_levels JSONB NOT NULL DEFAULT '["SELF","MANAGER","HR"]'::jsonb,
    is_predefined BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by_employee_id BIGINT REFERENCES public.employees(id),
    updated_by_employee_id BIGINT REFERENCES public.employees(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT appraisal_templates_weight_split_check CHECK (
        kra_weightage >= 0 AND competency_weightage >= 0 AND (kra_weightage + competency_weightage) = 100
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_appraisal_templates_name_lower
    ON public.appraisal_templates (LOWER(TRIM(name)));

CREATE TABLE IF NOT EXISTS public.appraisal_template_competencies (
    id BIGSERIAL PRIMARY KEY,
    appraisal_template_id BIGINT NOT NULL REFERENCES public.appraisal_templates(id) ON DELETE CASCADE,
    competency_name VARCHAR(100) NOT NULL,
    description VARCHAR(240),
    weightage NUMERIC(5,2) NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT appraisal_template_comp_weight_check CHECK (weightage > 0 AND weightage <= 100)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_appraisal_comp_name_lower
    ON public.appraisal_template_competencies (appraisal_template_id, LOWER(TRIM(competency_name)));

CREATE TABLE IF NOT EXISTS public.appraisal_template_questions (
    id BIGSERIAL PRIMARY KEY,
    appraisal_template_id BIGINT NOT NULL REFERENCES public.appraisal_templates(id) ON DELETE CASCADE,
    question_text VARCHAR(300) NOT NULL,
    target_role VARCHAR(20) NOT NULL DEFAULT 'BOTH',
    is_mandatory BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT appraisal_template_questions_role_check CHECK (
        target_role IN ('EMPLOYEE', 'MANAGER', 'BOTH')
    )
);

CREATE TABLE IF NOT EXISTS public.appraisal_cycles (
    id BIGSERIAL PRIMARY KEY,
    cycle_code VARCHAR(40) NOT NULL UNIQUE,
    cycle_name VARCHAR(100) NOT NULL,
    appraisal_template_id BIGINT NOT NULL REFERENCES public.appraisal_templates(id),
    kra_period_start DATE NOT NULL,
    kra_period_end DATE NOT NULL,
    self_review_deadline DATE NOT NULL,
    manager_review_deadline DATE NOT NULL,
    hr_calibration_deadline DATE NOT NULL,
    missing_kra_fallback VARCHAR(30) NOT NULL DEFAULT 'COMPETENCY_ONLY',
    status VARCHAR(25) NOT NULL DEFAULT 'DRAFT',
    launched_at TIMESTAMPTZ,
    closed_at TIMESTAMPTZ,
    created_by_employee_id BIGINT REFERENCES public.employees(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT appraisal_cycles_kra_window_check CHECK (kra_period_end >= kra_period_start),
    CONSTRAINT appraisal_cycles_fallback_check CHECK (missing_kra_fallback IN ('COMPETENCY_ONLY', 'BLOCK_IF_MISSING')),
    CONSTRAINT appraisal_cycles_status_check CHECK (status IN ('DRAFT', 'ACTIVE', 'CLOSED', 'CANCELLED'))
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_appraisal_cycles_name_lower
    ON public.appraisal_cycles (LOWER(TRIM(cycle_name)));

CREATE TABLE IF NOT EXISTS public.employee_appraisals (
    id BIGSERIAL PRIMARY KEY,
    appraisal_code VARCHAR(40) NOT NULL UNIQUE,
    cycle_id BIGINT NOT NULL REFERENCES public.appraisal_cycles(id) ON DELETE CASCADE,
    employee_id BIGINT NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
    reviewer_id BIGINT REFERENCES public.employees(id),
    appraisal_template_id BIGINT NOT NULL REFERENCES public.appraisal_templates(id),
    kra_assignment_id BIGINT REFERENCES public.kra_assignments(id) ON DELETE SET NULL,
    rating_scale_max INTEGER NOT NULL DEFAULT 5,
    kra_weightage_snapshot NUMERIC(5,2) NOT NULL,
    competency_weightage_snapshot NUMERIC(5,2) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING_SELF',
    kra_score NUMERIC(6,2),
    competency_score NUMERIC(6,2),
    final_score NUMERIC(6,2),
    final_rating_band VARCHAR(60),
    employee_remarks TEXT,
    manager_remarks TEXT,
    hr_remarks TEXT,
    self_submitted_at TIMESTAMPTZ,
    manager_reviewed_at TIMESTAMPTZ,
    hr_approved_at TIMESTAMPTZ,
    acknowledged_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT employee_appraisals_status_check CHECK (
        status IN ('DRAFT', 'PENDING_SELF', 'SELF_SUBMITTED', 'MANAGER_REVIEWED', 'HR_APPROVED', 'COMPLETED')
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_employee_appraisals_cycle_emp
    ON public.employee_appraisals (cycle_id, employee_id);

CREATE INDEX IF NOT EXISTS idx_employee_appraisals_employee_status
    ON public.employee_appraisals (employee_id, status);

CREATE INDEX IF NOT EXISTS idx_employee_appraisals_reviewer_status
    ON public.employee_appraisals (reviewer_id, status);

CREATE TABLE IF NOT EXISTS public.appraisal_rating_items (
    id BIGSERIAL PRIMARY KEY,
    appraisal_id BIGINT NOT NULL REFERENCES public.employee_appraisals(id) ON DELETE CASCADE,
    item_type VARCHAR(20) NOT NULL,
    source_kra_task_id BIGINT REFERENCES public.kra_assignment_tasks(id) ON DELETE SET NULL,
    source_competency_id BIGINT REFERENCES public.appraisal_template_competencies(id) ON DELETE SET NULL,
    item_title VARCHAR(120) NOT NULL,
    description VARCHAR(240),
    kpi_metric VARCHAR(150),
    target_value VARCHAR(240),
    weightage NUMERIC(5,2) NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 1,
    actual_achievement TEXT,
    self_rating NUMERIC(4,2),
    self_comments TEXT,
    manager_rating NUMERIC(4,2),
    manager_comments TEXT,
    weighted_points NUMERIC(6,2),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT appraisal_rating_items_type_check CHECK (item_type IN ('KRA', 'COMPETENCY')),
    CONSTRAINT appraisal_rating_items_weight_check CHECK (weightage > 0 AND weightage <= 100)
);

CREATE INDEX IF NOT EXISTS idx_appraisal_rating_items_appraisal
    ON public.appraisal_rating_items (appraisal_id, item_type, sort_order, id);

CREATE TABLE IF NOT EXISTS public.appraisal_question_responses (
    id BIGSERIAL PRIMARY KEY,
    appraisal_id BIGINT NOT NULL REFERENCES public.employee_appraisals(id) ON DELETE CASCADE,
    question_id BIGINT REFERENCES public.appraisal_template_questions(id) ON DELETE SET NULL,
    question_text VARCHAR(300) NOT NULL,
    target_role VARCHAR(20) NOT NULL,
    is_mandatory BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order INTEGER NOT NULL DEFAULT 1,
    employee_response TEXT,
    manager_response TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_appraisal_question_responses_appraisal
    ON public.appraisal_question_responses (appraisal_id, sort_order, id);

-- Backward compatibility for databases created with the earlier performance schema.
-- The newer code uses role_name/department_id/designation_id instead of role_code,
-- so legacy NOT NULL columns must not block inserts.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'kra_templates'
          AND column_name = 'role_code'
    ) THEN
        ALTER TABLE public.kra_templates ALTER COLUMN role_code DROP NOT NULL;
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'kra_assignments'
          AND column_name = 'role_code_snapshot'
    ) THEN
        ALTER TABLE public.kra_assignments ALTER COLUMN role_code_snapshot DROP NOT NULL;
    END IF;
END $$;
