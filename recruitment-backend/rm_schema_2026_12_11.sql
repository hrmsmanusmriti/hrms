--
-- PostgreSQL database dump
--

\restrict Vd85yq1XVjPOYF0aqqVrdz9qicAhUSY7yqPOdnovrGSKH5bUlDbw09vROL6GNzA

-- Dumped from database version 18.7 (Ubuntu 18.7-0ubuntu0.26.04.1)
-- Dumped by pg_dump version 18.7 (Ubuntu 18.7-0ubuntu0.26.04.1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: application_status_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.application_status_history (
    id bigint NOT NULL,
    job_application_id bigint NOT NULL,
    from_status character varying(35),
    to_status character varying(35) NOT NULL,
    changed_by_employee_id bigint,
    changed_by_candidate_id bigint,
    override_reason text,
    red_flags_snapshot jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: application_status_history_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.application_status_history_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: application_status_history_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.application_status_history_id_seq OWNED BY public.application_status_history.id;


--
-- Name: candidates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.candidates (
    id bigint NOT NULL,
    google_sub character varying(100) NOT NULL,
    email character varying(180) NOT NULL,
    email_verified boolean DEFAULT true NOT NULL,
    full_name character varying(150) NOT NULL,
    phone character varying(30),
    total_experience_years numeric(4,1) DEFAULT 0,
    current_company character varying(150),
    current_ctc numeric(12,2),
    expected_ctc numeric(12,2),
    notice_period_days integer DEFAULT 0,
    linkedin_url text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    highest_qualification character varying(100),
    college_name character varying(200),
    graduation_year integer,
    cgpa numeric(4,2),
    active_backlogs integer DEFAULT 0 NOT NULL,
    branch character varying(100),
    github_url character varying(255),
    skills jsonb DEFAULT '[]'::jsonb NOT NULL,
    current_city character varying(100),
    tenth_percentage numeric(5,2),
    twelfth_or_diploma_percentage numeric(5,2),
    CONSTRAINT candidates_active_backlogs_check CHECK (((active_backlogs >= 0) AND (active_backlogs <= 50))),
    CONSTRAINT candidates_cgpa_check CHECK (((cgpa IS NULL) OR ((cgpa >= (0)::numeric) AND (cgpa <= (100)::numeric)))),
    CONSTRAINT candidates_graduation_year_check CHECK (((graduation_year IS NULL) OR ((graduation_year >= 1980) AND (graduation_year <= 2035)))),
    CONSTRAINT candidates_tenth_percentage_check CHECK (((tenth_percentage IS NULL) OR ((tenth_percentage >= (0)::numeric) AND (tenth_percentage <= (100)::numeric)))),
    CONSTRAINT candidates_twelfth_or_diploma_percentage_check CHECK (((twelfth_or_diploma_percentage IS NULL) OR ((twelfth_or_diploma_percentage >= (0)::numeric) AND (twelfth_or_diploma_percentage <= (100)::numeric))))
);


--
-- Name: candidates_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.candidates_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: candidates_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.candidates_id_seq OWNED BY public.candidates.id;


--
-- Name: departments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.departments (
    id bigint NOT NULL,
    dept_code character varying(20) NOT NULL,
    name character varying(120) NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: departments_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.departments_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: departments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.departments_id_seq OWNED BY public.departments.id;


--
-- Name: designations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.designations (
    id bigint NOT NULL,
    code character varying(30) NOT NULL,
    title character varying(120) NOT NULL,
    level_rank integer DEFAULT 1 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: designations_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.designations_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: designations_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.designations_id_seq OWNED BY public.designations.id;


--
-- Name: employee_code_counters; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employee_code_counters (
    dept_code character varying(20) NOT NULL,
    year integer NOT NULL,
    last_seq integer DEFAULT 0 NOT NULL
);


--
-- Name: employee_documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employee_documents (
    id bigint NOT NULL,
    employee_id bigint NOT NULL,
    document_type character varying(50) NOT NULL,
    file_name character varying(255) NOT NULL,
    mime_type character varying(100) NOT NULL,
    file_size_bytes integer NOT NULL,
    file_data bytea NOT NULL,
    uploaded_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT employee_documents_file_size_bytes_check CHECK (((file_size_bytes > 0) AND (file_size_bytes <= 5242880)))
);


--
-- Name: employee_documents_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.employee_documents_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: employee_documents_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.employee_documents_id_seq OWNED BY public.employee_documents.id;


--
-- Name: employee_onboarding_tasks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employee_onboarding_tasks (
    id bigint NOT NULL,
    job_application_id bigint NOT NULL,
    employee_id bigint,
    phase character varying(25) NOT NULL,
    milestone_day integer DEFAULT 0 NOT NULL,
    task_title character varying(200) NOT NULL,
    task_description text,
    assigned_role_code character varying(40) NOT NULL,
    assigned_employee_id bigint,
    buddy_employee_id bigint,
    due_date date NOT NULL,
    is_completed boolean DEFAULT false NOT NULL,
    completed_by_employee_id bigint,
    completed_at timestamp with time zone,
    completion_notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT employee_onboarding_tasks_phase_check CHECK (((phase)::text = ANY ((ARRAY['PRE_BOARDING'::character varying, 'DAY_1'::character varying, 'FIRST_30_60_90'::character varying])::text[])))
);


--
-- Name: employee_onboarding_tasks_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.employee_onboarding_tasks_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: employee_onboarding_tasks_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.employee_onboarding_tasks_id_seq OWNED BY public.employee_onboarding_tasks.id;


--
-- Name: employees; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employees (
    id bigint NOT NULL,
    employee_code character varying(40) NOT NULL,
    full_name character varying(150) NOT NULL,
    email character varying(180) NOT NULL,
    password_hash text NOT NULL,
    role_code character varying(30) DEFAULT 'EMPLOYEE'::character varying NOT NULL,
    phone character varying(30),
    department_id bigint NOT NULL,
    designation_id bigint NOT NULL,
    work_location_id bigint NOT NULL,
    reporting_manager_id bigint,
    joining_date date NOT NULL,
    probation_review_date date,
    status character varying(30) DEFAULT 'PROBATION'::character varying NOT NULL,
    source_application_id bigint,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    password_reset_token_hash character varying(64),
    password_reset_expires_at timestamp with time zone,
    role character varying(100),
    CONSTRAINT employees_role_code_check CHECK (((role_code)::text = ANY (ARRAY[('ADMIN'::character varying)::text, ('HR_ADMIN'::character varying)::text, ('DEPT_MANAGER'::character varying)::text, ('INTERVIEWER'::character varying)::text, ('EMPLOYEE'::character varying)::text]))),
    CONSTRAINT employees_status_check CHECK (((status)::text = ANY ((ARRAY['PROBATION'::character varying, 'ACTIVE_EMPLOYEE'::character varying, 'INACTIVE'::character varying])::text[])))
);


--
-- Name: employees_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.employees_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: employees_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.employees_id_seq OWNED BY public.employees.id;


--
-- Name: interview_feedback; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.interview_feedback (
    id bigint NOT NULL,
    interview_schedule_id bigint NOT NULL,
    interviewer_employee_id bigint NOT NULL,
    technical_score numeric(3,1) NOT NULL,
    communication_score numeric(3,1) NOT NULL,
    problem_solving_score numeric(3,1) NOT NULL,
    overall_rating numeric(3,1) NOT NULL,
    recommendation character varying(30) NOT NULL,
    remarks text NOT NULL,
    submitted_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT interview_feedback_communication_score_check CHECK (((communication_score >= (0)::numeric) AND (communication_score <= (10)::numeric))),
    CONSTRAINT interview_feedback_overall_rating_check CHECK (((overall_rating >= (0)::numeric) AND (overall_rating <= (10)::numeric))),
    CONSTRAINT interview_feedback_problem_solving_score_check CHECK (((problem_solving_score >= (0)::numeric) AND (problem_solving_score <= (10)::numeric))),
    CONSTRAINT interview_feedback_recommendation_check CHECK (((recommendation)::text = ANY ((ARRAY['RECOMMENDED'::character varying, 'SECOND_ROUND_REQUIRED'::character varying, 'HOLD'::character varying, 'REJECT'::character varying])::text[]))),
    CONSTRAINT interview_feedback_technical_score_check CHECK (((technical_score >= (0)::numeric) AND (technical_score <= (10)::numeric)))
);


--
-- Name: interview_feedback_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.interview_feedback_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: interview_feedback_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.interview_feedback_id_seq OWNED BY public.interview_feedback.id;


--
-- Name: interview_panel_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.interview_panel_assignments (
    id bigint NOT NULL,
    interview_schedule_id bigint NOT NULL,
    interviewer_employee_id bigint NOT NULL
);


--
-- Name: interview_panel_assignments_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.interview_panel_assignments_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: interview_panel_assignments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.interview_panel_assignments_id_seq OWNED BY public.interview_panel_assignments.id;


--
-- Name: interview_schedules; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.interview_schedules (
    id bigint NOT NULL,
    job_application_id bigint NOT NULL,
    round_number integer NOT NULL,
    round_type character varying(30) NOT NULL,
    scheduled_date date NOT NULL,
    start_time time without time zone NOT NULL,
    end_time time without time zone NOT NULL,
    timezone character varying(64) DEFAULT 'Asia/Kolkata'::character varying NOT NULL,
    meeting_mode character varying(20) DEFAULT 'ONLINE'::character varying NOT NULL,
    meeting_link_or_room text NOT NULL,
    ics_uid character varying(150) NOT NULL,
    ics_sequence integer DEFAULT 0 NOT NULL,
    schedule_status character varying(25) DEFAULT 'SCHEDULED'::character varying NOT NULL,
    round_outcome character varying(30),
    scheduled_by_employee_id bigint NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT interview_schedules_meeting_mode_check CHECK (((meeting_mode)::text = ANY ((ARRAY['ONLINE'::character varying, 'IN_PERSON'::character varying])::text[]))),
    CONSTRAINT interview_schedules_round_number_check CHECK ((round_number > 0)),
    CONSTRAINT interview_schedules_round_outcome_check CHECK (((round_outcome)::text = ANY ((ARRAY['SHORTLISTED'::character varying, 'HOLD'::character varying, 'REJECTED'::character varying, 'SECOND_ROUND_REQUIRED'::character varying])::text[]))),
    CONSTRAINT interview_schedules_round_type_check CHECK (((round_type)::text = ANY ((ARRAY['HR'::character varying, 'TECHNICAL'::character varying, 'MANAGERIAL'::character varying, 'FINAL'::character varying])::text[]))),
    CONSTRAINT interview_schedules_schedule_status_check CHECK (((schedule_status)::text = ANY ((ARRAY['SCHEDULED'::character varying, 'ATTENDED'::character varying, 'NO_SHOW'::character varying, 'RESCHEDULED'::character varying, 'CANCELLED'::character varying])::text[])))
);


--
-- Name: interview_schedules_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.interview_schedules_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: interview_schedules_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.interview_schedules_id_seq OWNED BY public.interview_schedules.id;


--
-- Name: job_applications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.job_applications (
    id bigint NOT NULL,
    application_code character varying(40) NOT NULL,
    job_opening_id bigint NOT NULL,
    candidate_id bigint NOT NULL,
    source_channel character varying(40) DEFAULT 'CAREER_PORTAL'::character varying NOT NULL,
    cover_letter text,
    parsed_resume_json jsonb,
    ai_match_score numeric(5,2),
    ai_screening_summary text,
    status character varying(35) DEFAULT 'APPLIED'::character varying NOT NULL,
    current_round integer DEFAULT 0 NOT NULL,
    red_flags jsonb DEFAULT '[]'::jsonb NOT NULL,
    decision_by_employee_id bigint,
    decision_reason text,
    applied_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    resume_file_name character varying(255),
    resume_data bytea,
    CONSTRAINT job_applications_source_channel_check CHECK (((source_channel)::text = ANY (ARRAY[('CAREER_PORTAL'::character varying)::text, ('LINKEDIN'::character varying)::text, ('NAUKRI'::character varying)::text, ('INDEED'::character varying)::text, ('CAMPUS'::character varying)::text, ('AGENCY'::character varying)::text]))),
    CONSTRAINT job_applications_status_check CHECK (((status)::text = ANY ((ARRAY['APPLIED'::character varying, 'APPLICATION_SHORTLISTED'::character varying, 'INTERVIEW_ATTENDED'::character varying, 'HOLD'::character varying, 'REJECTED'::character varying, 'SELECTED'::character varying, 'ONBOARDED'::character varying, 'ARCHIVED'::character varying])::text[])))
);


--
-- Name: job_applications_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.job_applications_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: job_applications_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.job_applications_id_seq OWNED BY public.job_applications.id;


--
-- Name: job_offers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.job_offers (
    id bigint NOT NULL,
    offer_code character varying(40) NOT NULL,
    job_application_id bigint NOT NULL,
    designation_id bigint NOT NULL,
    work_location_id bigint NOT NULL,
    offered_ctc numeric(12,2) NOT NULL,
    joining_date date NOT NULL,
    offer_valid_until date NOT NULL,
    custom_remarks text,
    budget_override_approved_by bigint,
    status character varying(30) DEFAULT 'DRAFT'::character varying NOT NULL,
    offer_rendered_snapshot text,
    offer_letter_pdf bytea,
    offer_sent_at timestamp with time zone,
    offer_sent_by_employee_id bigint,
    candidate_responded_at timestamp with time zone,
    candidate_decline_reason text,
    appointment_rendered_snapshot text,
    appointment_letter_pdf bytea,
    appointment_issued_at timestamp with time zone,
    appointment_issued_by_employee_id bigint,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT job_offers_offered_ctc_check CHECK ((offered_ctc > (0)::numeric)),
    CONSTRAINT job_offers_status_check CHECK (((status)::text = ANY ((ARRAY['DRAFT'::character varying, 'SENT'::character varying, 'ACCEPTED'::character varying, 'DECLINED'::character varying, 'EXPIRED'::character varying, 'APPOINTMENT_ISSUED'::character varying])::text[])))
);


--
-- Name: job_offers_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.job_offers_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: job_offers_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.job_offers_id_seq OWNED BY public.job_offers.id;


--
-- Name: job_openings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.job_openings (
    id bigint NOT NULL,
    job_code character varying(40) NOT NULL,
    requisition_id bigint NOT NULL,
    department_id bigint NOT NULL,
    designation_id bigint NOT NULL,
    work_location_id bigint NOT NULL,
    title character varying(150) NOT NULL,
    description text NOT NULL,
    required_skills jsonb DEFAULT '[]'::jsonb NOT NULL,
    min_experience_years numeric(4,1) DEFAULT 0 NOT NULL,
    max_experience_years numeric(4,1) NOT NULL,
    min_ctc numeric(12,2) NOT NULL,
    max_ctc numeric(12,2) NOT NULL,
    vacancies integer NOT NULL,
    filled_count integer DEFAULT 0 NOT NULL,
    published_at date,
    expires_at date NOT NULL,
    status character varying(30) DEFAULT 'DRAFT'::character varying NOT NULL,
    archived_by_employee_id bigint,
    archived_at timestamp with time zone,
    archive_reason text,
    created_by_employee_id bigint NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    employment_type character varying(30) DEFAULT 'FULL_TIME'::character varying NOT NULL,
    work_mode character varying(20) DEFAULT 'ON_SITE'::character varying NOT NULL,
    max_notice_period_days integer DEFAULT 30 NOT NULL,
    preferred_skills jsonb DEFAULT '[]'::jsonb NOT NULL,
    eligibility_criteria text,
    application_form_config jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT job_openings_employment_type_check CHECK (((employment_type)::text = ANY ((ARRAY['FULL_TIME'::character varying, 'INTERNSHIP'::character varying, 'CONTRACT'::character varying, 'INTERN_TO_FTE'::character varying])::text[]))),
    CONSTRAINT job_openings_filled_count_check CHECK ((filled_count >= 0)),
    CONSTRAINT job_openings_max_exp_check CHECK (((max_experience_years IS NULL) OR (max_experience_years >= min_experience_years))),
    CONSTRAINT job_openings_max_notice_period_days_check CHECK ((max_notice_period_days >= 0)),
    CONSTRAINT job_openings_status_check CHECK (((status)::text = ANY ((ARRAY['DRAFT'::character varying, 'OPEN'::character varying, 'ON_HOLD'::character varying, 'EXPIRY_PENDING_HR'::character varying, 'CLOSED'::character varying, 'ARCHIVED'::character varying])::text[]))),
    CONSTRAINT job_openings_vacancies_check CHECK ((vacancies > 0)),
    CONSTRAINT job_openings_work_mode_check CHECK (((work_mode)::text = ANY ((ARRAY['ON_SITE'::character varying, 'HYBRID'::character varying, 'REMOTE'::character varying])::text[])))
);


--
-- Name: job_openings_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.job_openings_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: job_openings_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.job_openings_id_seq OWNED BY public.job_openings.id;


--
-- Name: job_posting_channels; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.job_posting_channels (
    id bigint NOT NULL,
    job_opening_id bigint NOT NULL,
    channel_name character varying(40) NOT NULL,
    external_url text,
    is_active boolean DEFAULT true NOT NULL,
    posted_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT job_posting_channels_channel_name_check CHECK (((channel_name)::text = ANY ((ARRAY['CAREER_PORTAL'::character varying, 'LINKEDIN'::character varying, 'NAUKRI'::character varying, 'INDEED'::character varying, 'EMPLOYEE_REFERRAL'::character varying, 'CAMPUS'::character varying, 'AGENCY'::character varying])::text[])))
);


--
-- Name: job_posting_channels_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.job_posting_channels_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: job_posting_channels_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.job_posting_channels_id_seq OWNED BY public.job_posting_channels.id;


--
-- Name: letter_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.letter_templates (
    id bigint NOT NULL,
    template_type character varying(30) NOT NULL,
    header_title character varying(150) NOT NULL,
    subject_line character varying(255) NOT NULL,
    opening_body text NOT NULL,
    compensation_terms_body text NOT NULL,
    closing_body text NOT NULL,
    signatory_name character varying(120) NOT NULL,
    signatory_title character varying(120) NOT NULL,
    updated_by_employee_id bigint,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT letter_templates_template_type_check CHECK (((template_type)::text = ANY ((ARRAY['OFFER_LETTER'::character varying, 'APPOINTMENT_LETTER'::character varying])::text[])))
);


--
-- Name: letter_templates_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.letter_templates_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: letter_templates_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.letter_templates_id_seq OWNED BY public.letter_templates.id;


--
-- Name: manpower_requisitions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.manpower_requisitions (
    id bigint NOT NULL,
    requisition_code character varying(40) NOT NULL,
    department_id bigint NOT NULL,
    designation_id bigint NOT NULL,
    work_location_id bigint NOT NULL,
    requested_by_employee_id bigint NOT NULL,
    headcount_requested integer NOT NULL,
    min_experience_years numeric(4,1) DEFAULT 0 NOT NULL,
    max_experience_years numeric(4,1) NOT NULL,
    budget_min_ctc numeric(12,2) NOT NULL,
    budget_max_ctc numeric(12,2) NOT NULL,
    target_joining_date date NOT NULL,
    justification text NOT NULL,
    status character varying(30) DEFAULT 'PENDING_HR_APPROVAL'::character varying NOT NULL,
    reviewed_by_employee_id bigint,
    reviewed_at timestamp with time zone,
    decision_reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    requisition_type character varying(30) DEFAULT 'NEW_POSITION'::character varying NOT NULL,
    employment_type character varying(30) DEFAULT 'FULL_TIME'::character varying NOT NULL,
    work_mode character varying(20) DEFAULT 'ON_SITE'::character varying NOT NULL,
    priority character varying(20) DEFAULT 'MEDIUM'::character varying NOT NULL,
    experience_level character varying(20) DEFAULT 'ENTRY'::character varying NOT NULL,
    hr_review_notes text,
    approved_by_employee_id bigint,
    approved_at timestamp with time zone,
    CONSTRAINT manpower_requisitions_employment_type_check CHECK (((employment_type)::text = ANY ((ARRAY['FULL_TIME'::character varying, 'INTERNSHIP'::character varying, 'CONTRACT'::character varying, 'INTERN_TO_FTE'::character varying])::text[]))),
    CONSTRAINT manpower_requisitions_experience_level_check CHECK (((experience_level)::text = ANY (ARRAY[('INTERN'::character varying)::text, ('ENTRY'::character varying)::text, ('MID'::character varying)::text, ('SENIOR'::character varying)::text]))),
    CONSTRAINT manpower_requisitions_headcount_requested_check CHECK ((headcount_requested > 0)),
    CONSTRAINT manpower_requisitions_max_exp_check CHECK (((max_experience_years IS NULL) OR (max_experience_years >= min_experience_years))),
    CONSTRAINT manpower_requisitions_priority_check CHECK (((priority)::text = ANY ((ARRAY['LOW'::character varying, 'MEDIUM'::character varying, 'HIGH'::character varying, 'CRITICAL'::character varying])::text[]))),
    CONSTRAINT manpower_requisitions_requisition_type_check CHECK (((requisition_type)::text = ANY ((ARRAY['NEW_POSITION'::character varying, 'REPLACEMENT'::character varying, 'FRESHER_INTAKE'::character varying, 'INTERN_TO_FTE'::character varying])::text[]))),
    CONSTRAINT manpower_requisitions_status_check CHECK (((status)::text = ANY (ARRAY[('PENDING_HR_APPROVAL'::character varying)::text, ('PENDING_ADMIN_APPROVAL'::character varying)::text, ('APPROVED'::character varying)::text, ('DECLINED'::character varying)::text]))),
    CONSTRAINT manpower_requisitions_work_mode_check CHECK (((work_mode)::text = ANY ((ARRAY['ON_SITE'::character varying, 'HYBRID'::character varying, 'REMOTE'::character varying])::text[])))
);


--
-- Name: manpower_requisitions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.manpower_requisitions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: manpower_requisitions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.manpower_requisitions_id_seq OWNED BY public.manpower_requisitions.id;


--
-- Name: refresh_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.refresh_tokens (
    id bigint NOT NULL,
    actor_type character varying(16) NOT NULL,
    actor_id bigint NOT NULL,
    token_hash character varying(64) NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT refresh_tokens_actor_type_check CHECK (((actor_type)::text = ANY ((ARRAY['EMPLOYEE'::character varying, 'CANDIDATE'::character varying])::text[])))
);


--
-- Name: refresh_tokens_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.refresh_tokens_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: refresh_tokens_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.refresh_tokens_id_seq OWNED BY public.refresh_tokens.id;


--
-- Name: work_locations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.work_locations (
    id bigint NOT NULL,
    code character varying(30) NOT NULL,
    name character varying(120) NOT NULL,
    city character varying(80) NOT NULL,
    state character varying(80) NOT NULL,
    timezone character varying(64) DEFAULT 'Asia/Kolkata'::character varying NOT NULL,
    is_active boolean DEFAULT true NOT NULL
);


--
-- Name: work_locations_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.work_locations_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: work_locations_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.work_locations_id_seq OWNED BY public.work_locations.id;


--
-- Name: application_status_history id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.application_status_history ALTER COLUMN id SET DEFAULT nextval('public.application_status_history_id_seq'::regclass);


--
-- Name: candidates id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.candidates ALTER COLUMN id SET DEFAULT nextval('public.candidates_id_seq'::regclass);


--
-- Name: departments id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.departments ALTER COLUMN id SET DEFAULT nextval('public.departments_id_seq'::regclass);


--
-- Name: designations id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.designations ALTER COLUMN id SET DEFAULT nextval('public.designations_id_seq'::regclass);


--
-- Name: employee_documents id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_documents ALTER COLUMN id SET DEFAULT nextval('public.employee_documents_id_seq'::regclass);


--
-- Name: employee_onboarding_tasks id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_onboarding_tasks ALTER COLUMN id SET DEFAULT nextval('public.employee_onboarding_tasks_id_seq'::regclass);


--
-- Name: employees id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees ALTER COLUMN id SET DEFAULT nextval('public.employees_id_seq'::regclass);


--
-- Name: interview_feedback id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interview_feedback ALTER COLUMN id SET DEFAULT nextval('public.interview_feedback_id_seq'::regclass);


--
-- Name: interview_panel_assignments id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interview_panel_assignments ALTER COLUMN id SET DEFAULT nextval('public.interview_panel_assignments_id_seq'::regclass);


--
-- Name: interview_schedules id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interview_schedules ALTER COLUMN id SET DEFAULT nextval('public.interview_schedules_id_seq'::regclass);


--
-- Name: job_applications id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_applications ALTER COLUMN id SET DEFAULT nextval('public.job_applications_id_seq'::regclass);


--
-- Name: job_offers id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_offers ALTER COLUMN id SET DEFAULT nextval('public.job_offers_id_seq'::regclass);


--
-- Name: job_openings id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_openings ALTER COLUMN id SET DEFAULT nextval('public.job_openings_id_seq'::regclass);


--
-- Name: job_posting_channels id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_posting_channels ALTER COLUMN id SET DEFAULT nextval('public.job_posting_channels_id_seq'::regclass);


--
-- Name: letter_templates id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.letter_templates ALTER COLUMN id SET DEFAULT nextval('public.letter_templates_id_seq'::regclass);


--
-- Name: manpower_requisitions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.manpower_requisitions ALTER COLUMN id SET DEFAULT nextval('public.manpower_requisitions_id_seq'::regclass);


--
-- Name: refresh_tokens id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refresh_tokens ALTER COLUMN id SET DEFAULT nextval('public.refresh_tokens_id_seq'::regclass);


--
-- Name: work_locations id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.work_locations ALTER COLUMN id SET DEFAULT nextval('public.work_locations_id_seq'::regclass);


--
-- Name: application_status_history application_status_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.application_status_history
    ADD CONSTRAINT application_status_history_pkey PRIMARY KEY (id);


--
-- Name: candidates candidates_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.candidates
    ADD CONSTRAINT candidates_email_key UNIQUE (email);


--
-- Name: candidates candidates_google_sub_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.candidates
    ADD CONSTRAINT candidates_google_sub_key UNIQUE (google_sub);


--
-- Name: candidates candidates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.candidates
    ADD CONSTRAINT candidates_pkey PRIMARY KEY (id);


--
-- Name: departments departments_dept_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_dept_code_key UNIQUE (dept_code);


--
-- Name: departments departments_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_name_key UNIQUE (name);


--
-- Name: departments departments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_pkey PRIMARY KEY (id);


--
-- Name: designations designations_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.designations
    ADD CONSTRAINT designations_code_key UNIQUE (code);


--
-- Name: designations designations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.designations
    ADD CONSTRAINT designations_pkey PRIMARY KEY (id);


--
-- Name: designations designations_title_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.designations
    ADD CONSTRAINT designations_title_key UNIQUE (title);


--
-- Name: employee_code_counters employee_code_counters_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_code_counters
    ADD CONSTRAINT employee_code_counters_pkey PRIMARY KEY (dept_code, year);


--
-- Name: employee_documents employee_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_documents
    ADD CONSTRAINT employee_documents_pkey PRIMARY KEY (id);


--
-- Name: employee_onboarding_tasks employee_onboarding_tasks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_onboarding_tasks
    ADD CONSTRAINT employee_onboarding_tasks_pkey PRIMARY KEY (id);


--
-- Name: employees employees_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT employees_email_key UNIQUE (email);


--
-- Name: employees employees_employee_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT employees_employee_code_key UNIQUE (employee_code);


--
-- Name: employees employees_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT employees_pkey PRIMARY KEY (id);


--
-- Name: interview_feedback interview_feedback_interview_schedule_id_interviewer_employ_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interview_feedback
    ADD CONSTRAINT interview_feedback_interview_schedule_id_interviewer_employ_key UNIQUE (interview_schedule_id, interviewer_employee_id);


--
-- Name: interview_feedback interview_feedback_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interview_feedback
    ADD CONSTRAINT interview_feedback_pkey PRIMARY KEY (id);


--
-- Name: interview_panel_assignments interview_panel_assignments_interview_schedule_id_interview_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interview_panel_assignments
    ADD CONSTRAINT interview_panel_assignments_interview_schedule_id_interview_key UNIQUE (interview_schedule_id, interviewer_employee_id);


--
-- Name: interview_panel_assignments interview_panel_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interview_panel_assignments
    ADD CONSTRAINT interview_panel_assignments_pkey PRIMARY KEY (id);


--
-- Name: interview_schedules interview_schedules_ics_uid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interview_schedules
    ADD CONSTRAINT interview_schedules_ics_uid_key UNIQUE (ics_uid);


--
-- Name: interview_schedules interview_schedules_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interview_schedules
    ADD CONSTRAINT interview_schedules_pkey PRIMARY KEY (id);


--
-- Name: job_applications job_applications_application_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_applications
    ADD CONSTRAINT job_applications_application_code_key UNIQUE (application_code);


--
-- Name: job_applications job_applications_job_opening_id_candidate_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_applications
    ADD CONSTRAINT job_applications_job_opening_id_candidate_id_key UNIQUE (job_opening_id, candidate_id);


--
-- Name: job_applications job_applications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_applications
    ADD CONSTRAINT job_applications_pkey PRIMARY KEY (id);


--
-- Name: job_offers job_offers_job_application_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_offers
    ADD CONSTRAINT job_offers_job_application_id_key UNIQUE (job_application_id);


--
-- Name: job_offers job_offers_offer_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_offers
    ADD CONSTRAINT job_offers_offer_code_key UNIQUE (offer_code);


--
-- Name: job_offers job_offers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_offers
    ADD CONSTRAINT job_offers_pkey PRIMARY KEY (id);


--
-- Name: job_openings job_openings_job_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_openings
    ADD CONSTRAINT job_openings_job_code_key UNIQUE (job_code);


--
-- Name: job_openings job_openings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_openings
    ADD CONSTRAINT job_openings_pkey PRIMARY KEY (id);


--
-- Name: job_posting_channels job_posting_channels_job_opening_id_channel_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_posting_channels
    ADD CONSTRAINT job_posting_channels_job_opening_id_channel_name_key UNIQUE (job_opening_id, channel_name);


--
-- Name: job_posting_channels job_posting_channels_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_posting_channels
    ADD CONSTRAINT job_posting_channels_pkey PRIMARY KEY (id);


--
-- Name: letter_templates letter_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.letter_templates
    ADD CONSTRAINT letter_templates_pkey PRIMARY KEY (id);


--
-- Name: letter_templates letter_templates_template_type_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.letter_templates
    ADD CONSTRAINT letter_templates_template_type_key UNIQUE (template_type);


--
-- Name: manpower_requisitions manpower_requisitions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.manpower_requisitions
    ADD CONSTRAINT manpower_requisitions_pkey PRIMARY KEY (id);


--
-- Name: manpower_requisitions manpower_requisitions_requisition_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.manpower_requisitions
    ADD CONSTRAINT manpower_requisitions_requisition_code_key UNIQUE (requisition_code);


--
-- Name: refresh_tokens refresh_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refresh_tokens
    ADD CONSTRAINT refresh_tokens_pkey PRIMARY KEY (id);


--
-- Name: refresh_tokens refresh_tokens_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refresh_tokens
    ADD CONSTRAINT refresh_tokens_token_hash_key UNIQUE (token_hash);


--
-- Name: work_locations work_locations_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.work_locations
    ADD CONSTRAINT work_locations_code_key UNIQUE (code);


--
-- Name: work_locations work_locations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.work_locations
    ADD CONSTRAINT work_locations_pkey PRIMARY KEY (id);


--
-- Name: idx_apps_candidate; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_apps_candidate ON public.job_applications USING btree (candidate_id);


--
-- Name: idx_apps_opening_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_apps_opening_status ON public.job_applications USING btree (job_opening_id, status);


--
-- Name: idx_employees_password_reset_hash; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_employees_password_reset_hash ON public.employees USING btree (password_reset_token_hash) WHERE (password_reset_token_hash IS NOT NULL);


--
-- Name: idx_onboarding_app_phase; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_onboarding_app_phase ON public.employee_onboarding_tasks USING btree (job_application_id, phase, is_completed);


--
-- Name: idx_openings_status_expiry; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_openings_status_expiry ON public.job_openings USING btree (status, expires_at);


--
-- Name: idx_panel_interviewer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_panel_interviewer ON public.interview_panel_assignments USING btree (interviewer_employee_id);


--
-- Name: idx_refresh_tokens_actor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_refresh_tokens_actor ON public.refresh_tokens USING btree (actor_type, actor_id);


--
-- Name: idx_req_dept_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_req_dept_status ON public.manpower_requisitions USING btree (department_id, status);


--
-- Name: idx_schedules_date_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_schedules_date_status ON public.interview_schedules USING btree (scheduled_date, schedule_status);


--
-- Name: application_status_history application_status_history_changed_by_candidate_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.application_status_history
    ADD CONSTRAINT application_status_history_changed_by_candidate_id_fkey FOREIGN KEY (changed_by_candidate_id) REFERENCES public.candidates(id);


--
-- Name: application_status_history application_status_history_changed_by_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.application_status_history
    ADD CONSTRAINT application_status_history_changed_by_employee_id_fkey FOREIGN KEY (changed_by_employee_id) REFERENCES public.employees(id);


--
-- Name: application_status_history application_status_history_job_application_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.application_status_history
    ADD CONSTRAINT application_status_history_job_application_id_fkey FOREIGN KEY (job_application_id) REFERENCES public.job_applications(id) ON DELETE CASCADE;


--
-- Name: employee_documents employee_documents_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_documents
    ADD CONSTRAINT employee_documents_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: employee_onboarding_tasks employee_onboarding_tasks_assigned_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_onboarding_tasks
    ADD CONSTRAINT employee_onboarding_tasks_assigned_employee_id_fkey FOREIGN KEY (assigned_employee_id) REFERENCES public.employees(id);


--
-- Name: employee_onboarding_tasks employee_onboarding_tasks_buddy_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_onboarding_tasks
    ADD CONSTRAINT employee_onboarding_tasks_buddy_employee_id_fkey FOREIGN KEY (buddy_employee_id) REFERENCES public.employees(id);


--
-- Name: employee_onboarding_tasks employee_onboarding_tasks_completed_by_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_onboarding_tasks
    ADD CONSTRAINT employee_onboarding_tasks_completed_by_employee_id_fkey FOREIGN KEY (completed_by_employee_id) REFERENCES public.employees(id);


--
-- Name: employee_onboarding_tasks employee_onboarding_tasks_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_onboarding_tasks
    ADD CONSTRAINT employee_onboarding_tasks_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: employee_onboarding_tasks employee_onboarding_tasks_job_application_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_onboarding_tasks
    ADD CONSTRAINT employee_onboarding_tasks_job_application_id_fkey FOREIGN KEY (job_application_id) REFERENCES public.job_applications(id) ON DELETE CASCADE;


--
-- Name: employees employees_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT employees_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.departments(id);


--
-- Name: employees employees_designation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT employees_designation_id_fkey FOREIGN KEY (designation_id) REFERENCES public.designations(id);


--
-- Name: employees employees_reporting_manager_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT employees_reporting_manager_id_fkey FOREIGN KEY (reporting_manager_id) REFERENCES public.employees(id);


--
-- Name: employees employees_work_location_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT employees_work_location_id_fkey FOREIGN KEY (work_location_id) REFERENCES public.work_locations(id);


--
-- Name: interview_feedback interview_feedback_interview_schedule_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interview_feedback
    ADD CONSTRAINT interview_feedback_interview_schedule_id_fkey FOREIGN KEY (interview_schedule_id) REFERENCES public.interview_schedules(id) ON DELETE CASCADE;


--
-- Name: interview_feedback interview_feedback_interviewer_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interview_feedback
    ADD CONSTRAINT interview_feedback_interviewer_employee_id_fkey FOREIGN KEY (interviewer_employee_id) REFERENCES public.employees(id);


--
-- Name: interview_panel_assignments interview_panel_assignments_interview_schedule_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interview_panel_assignments
    ADD CONSTRAINT interview_panel_assignments_interview_schedule_id_fkey FOREIGN KEY (interview_schedule_id) REFERENCES public.interview_schedules(id) ON DELETE CASCADE;


--
-- Name: interview_panel_assignments interview_panel_assignments_interviewer_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interview_panel_assignments
    ADD CONSTRAINT interview_panel_assignments_interviewer_employee_id_fkey FOREIGN KEY (interviewer_employee_id) REFERENCES public.employees(id);


--
-- Name: interview_schedules interview_schedules_job_application_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interview_schedules
    ADD CONSTRAINT interview_schedules_job_application_id_fkey FOREIGN KEY (job_application_id) REFERENCES public.job_applications(id) ON DELETE CASCADE;


--
-- Name: interview_schedules interview_schedules_scheduled_by_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interview_schedules
    ADD CONSTRAINT interview_schedules_scheduled_by_employee_id_fkey FOREIGN KEY (scheduled_by_employee_id) REFERENCES public.employees(id);


--
-- Name: job_applications job_applications_candidate_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_applications
    ADD CONSTRAINT job_applications_candidate_id_fkey FOREIGN KEY (candidate_id) REFERENCES public.candidates(id);


--
-- Name: job_applications job_applications_decision_by_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_applications
    ADD CONSTRAINT job_applications_decision_by_employee_id_fkey FOREIGN KEY (decision_by_employee_id) REFERENCES public.employees(id);


--
-- Name: job_applications job_applications_job_opening_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_applications
    ADD CONSTRAINT job_applications_job_opening_id_fkey FOREIGN KEY (job_opening_id) REFERENCES public.job_openings(id);


--
-- Name: job_offers job_offers_appointment_issued_by_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_offers
    ADD CONSTRAINT job_offers_appointment_issued_by_employee_id_fkey FOREIGN KEY (appointment_issued_by_employee_id) REFERENCES public.employees(id);


--
-- Name: job_offers job_offers_budget_override_approved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_offers
    ADD CONSTRAINT job_offers_budget_override_approved_by_fkey FOREIGN KEY (budget_override_approved_by) REFERENCES public.employees(id);


--
-- Name: job_offers job_offers_designation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_offers
    ADD CONSTRAINT job_offers_designation_id_fkey FOREIGN KEY (designation_id) REFERENCES public.designations(id);


--
-- Name: job_offers job_offers_job_application_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_offers
    ADD CONSTRAINT job_offers_job_application_id_fkey FOREIGN KEY (job_application_id) REFERENCES public.job_applications(id);


--
-- Name: job_offers job_offers_offer_sent_by_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_offers
    ADD CONSTRAINT job_offers_offer_sent_by_employee_id_fkey FOREIGN KEY (offer_sent_by_employee_id) REFERENCES public.employees(id);


--
-- Name: job_offers job_offers_work_location_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_offers
    ADD CONSTRAINT job_offers_work_location_id_fkey FOREIGN KEY (work_location_id) REFERENCES public.work_locations(id);


--
-- Name: job_openings job_openings_archived_by_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_openings
    ADD CONSTRAINT job_openings_archived_by_employee_id_fkey FOREIGN KEY (archived_by_employee_id) REFERENCES public.employees(id);


--
-- Name: job_openings job_openings_created_by_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_openings
    ADD CONSTRAINT job_openings_created_by_employee_id_fkey FOREIGN KEY (created_by_employee_id) REFERENCES public.employees(id);


--
-- Name: job_openings job_openings_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_openings
    ADD CONSTRAINT job_openings_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.departments(id);


--
-- Name: job_openings job_openings_designation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_openings
    ADD CONSTRAINT job_openings_designation_id_fkey FOREIGN KEY (designation_id) REFERENCES public.designations(id);


--
-- Name: job_openings job_openings_requisition_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_openings
    ADD CONSTRAINT job_openings_requisition_id_fkey FOREIGN KEY (requisition_id) REFERENCES public.manpower_requisitions(id);


--
-- Name: job_openings job_openings_work_location_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_openings
    ADD CONSTRAINT job_openings_work_location_id_fkey FOREIGN KEY (work_location_id) REFERENCES public.work_locations(id);


--
-- Name: job_posting_channels job_posting_channels_job_opening_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_posting_channels
    ADD CONSTRAINT job_posting_channels_job_opening_id_fkey FOREIGN KEY (job_opening_id) REFERENCES public.job_openings(id) ON DELETE CASCADE;


--
-- Name: letter_templates letter_templates_updated_by_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.letter_templates
    ADD CONSTRAINT letter_templates_updated_by_employee_id_fkey FOREIGN KEY (updated_by_employee_id) REFERENCES public.employees(id);


--
-- Name: manpower_requisitions manpower_requisitions_approved_by_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.manpower_requisitions
    ADD CONSTRAINT manpower_requisitions_approved_by_employee_id_fkey FOREIGN KEY (approved_by_employee_id) REFERENCES public.employees(id);


--
-- Name: manpower_requisitions manpower_requisitions_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.manpower_requisitions
    ADD CONSTRAINT manpower_requisitions_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.departments(id);


--
-- Name: manpower_requisitions manpower_requisitions_designation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.manpower_requisitions
    ADD CONSTRAINT manpower_requisitions_designation_id_fkey FOREIGN KEY (designation_id) REFERENCES public.designations(id);


--
-- Name: manpower_requisitions manpower_requisitions_requested_by_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.manpower_requisitions
    ADD CONSTRAINT manpower_requisitions_requested_by_employee_id_fkey FOREIGN KEY (requested_by_employee_id) REFERENCES public.employees(id);


--
-- Name: manpower_requisitions manpower_requisitions_reviewed_by_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.manpower_requisitions
    ADD CONSTRAINT manpower_requisitions_reviewed_by_employee_id_fkey FOREIGN KEY (reviewed_by_employee_id) REFERENCES public.employees(id);


--
-- Name: manpower_requisitions manpower_requisitions_work_location_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.manpower_requisitions
    ADD CONSTRAINT manpower_requisitions_work_location_id_fkey FOREIGN KEY (work_location_id) REFERENCES public.work_locations(id);


--
-- PostgreSQL database dump complete
--

\unrestrict Vd85yq1XVjPOYF0aqqVrdz9qicAhUSY7yqPOdnovrGSKH5bUlDbw09vROL6GNzA

