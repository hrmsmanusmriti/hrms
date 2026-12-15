-- Performance Management (KRA Templates & Assignments) Schema for HRMS RM Database
-- Compatible with PostgreSQL 14+

CREATE TABLE IF NOT EXISTS public.kra_templates (
    id BIGSERIAL PRIMARY KEY,
    template_code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(80) NOT NULL,
    department VARCHAR(60) NOT NULL,
    description VARCHAR(300),
    is_predefined BOOLEAN NOT NULL DEFAULT FALSE,
    created_by_employee_id BIGINT REFERENCES public.employees(id),
    updated_by_employee_id BIGINT REFERENCES public.employees(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_kra_templates_name_lower
    ON public.kra_templates (LOWER(TRIM(name)));

CREATE INDEX IF NOT EXISTS idx_kra_templates_department
    ON public.kra_templates (department);

CREATE TABLE IF NOT EXISTS public.kra_template_items (
    id BIGSERIAL PRIMARY KEY,
    template_id BIGINT NOT NULL REFERENCES public.kra_templates(id) ON DELETE CASCADE,
    item_code VARCHAR(60) NOT NULL,
    title VARCHAR(100) NOT NULL,
    description VARCHAR(240),
    weightage NUMERIC(5,2) NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT kra_template_items_weightage_check CHECK (weightage > 0 AND weightage <= 100)
);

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
    submitted_at TIMESTAMPTZ,
    reviewed_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT kra_assignments_period_check CHECK (period_end >= period_start),
    CONSTRAINT kra_assignments_progress_check CHECK (overall_progress >= 0 AND overall_progress <= 100),
    CONSTRAINT kra_assignments_status_check CHECK (
        status IN ('ASSIGNED', 'IN_PROGRESS', 'SUBMITTED', 'REVIEWED', 'COMPLETED', 'CANCELLED')
    )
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

CREATE INDEX IF NOT EXISTS idx_kra_assignment_tasks_assignment
    ON public.kra_assignment_tasks (assignment_id, sort_order, id);
