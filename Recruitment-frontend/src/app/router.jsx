
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import MainLayout from "../layouts/MainLayout";

// Authentication Pages
import Login from "../features/auth/pages/Login";
import GoogleAuthCallback from "../features/auth/pages/GoogleAuthCallback";
import ProtectedRoute from "../features/auth/components/ProtectedRoute";

// Existing Dashboard Pages
import Dashboard from "../features/dashboard/pages/Dashboard";
import RequisitionDashboard from "../features/requisition/pages/RequisitionDashboard";
import JobOpeningDashboard from "../features/job-opening/pages/JobOpeningDashboard";
import JobApplicationDashboard from "../features/job-application/pages/JobApplicationDashboard";

// HR Performance Module
import PerformanceLayout from "../features/performance/layouts/PerformanceLayout";
import PerformanceDashboard from "../features/performance/pages/PerformanceDashboard";
import KraTemplates from "../features/performance/pages/KraTemplates";
import KraAssignments from "../features/performance/pages/KraAssignments";
import AppraisalTemplates from "../features/performance/pages/AppraisalTemplates";
import AppraisalCycles from "../features/performance/pages/AppraisalCycles";
import EmployeeAppraisals from "../features/performance/pages/EmployeeAppraisals";

// Role Dashboard Pages
import DepartmentManagerDashboard from "../features/dashboard/pages/DepartmentManagerDashboard";
import InterviewerDashboard from "../features/dashboard/pages/InterviewerDashboard";
import EmployeeDashboard from "../features/dashboard/pages/EmployeeDashboard";

function Router() {
  return (
    <BrowserRouter>
      <Routes>

        {/* ================= PUBLIC ROUTES ================= */}

        <Route
          path="/"
          element={<Navigate to="/login" replace />}
        />

        <Route path="/login" element={<Login />} />

        <Route
          path="/forgot-password"
          element={<Login />}
        />

        <Route
          path="/reset-password"
          element={<Login />}
        />

        {/* Candidate Google Authentication */}
        <Route
          path="/careers/auth-callback"
          element={<GoogleAuthCallback />}
        />


        {/* ================= COMMON REQUISITION ROUTES ================= */}
        {/* ADMIN, HR_ADMIN and DEPT_MANAGER can access */}

        <Route
          element={
            <ProtectedRoute
              allowedRoles={["ADMIN", "HR_ADMIN", "DEPT_MANAGER"]}
            />
          }
        >
          <Route element={<MainLayout />}>

            <Route
              path="/requisitions"
              element={<RequisitionDashboard />}
            />

            {/* Backward-compatible URLs */}
            <Route
              path="/hr-admin/requisitions"
              element={<RequisitionDashboard />}
            />

            <Route
              path="/department-manager/requisitions"
              element={<RequisitionDashboard />}
            />

          </Route>
        </Route>


        {/* ================= ADMIN & HR ADMIN ROUTES ================= */}

        <Route
          element={
            <ProtectedRoute allowedRoles={["ADMIN", "HR_ADMIN"]} />
          }
        >
          <Route element={<MainLayout />}>

            <Route
              path="/hr-admin/dashboard"
              element={<Dashboard />}
            />

            <Route
              path="/hr-admin/jobs"
              element={<JobOpeningDashboard />}
            />

            <Route
              path="/hr-admin/applications"
              element={<JobApplicationDashboard />}
            />

            {/* HR Performance module */}
            <Route path="/hr/performance" element={<PerformanceLayout />}>
              <Route
                index
                element={
                  <Navigate to="/hr/performance/dashboard" replace />
                }
              />

              <Route
                path="dashboard"
                element={<PerformanceDashboard />}
              />

              <Route
                path="templates"
                element={<KraTemplates />}
              />

              <Route
                path="assignments"
                element={<KraAssignments />}
              />

              <Route
                path="appraisal-templates"
                element={<AppraisalTemplates />}
              />

              <Route
                path="appraisal-cycles"
                element={<AppraisalCycles />}
              />

              <Route
                path="appraisals"
                element={<EmployeeAppraisals />}
              />
            </Route>

          </Route>
        </Route>


        {/* ================= DEPARTMENT MANAGER ROUTES ================= */}

        <Route
          element={
            <ProtectedRoute allowedRoles={["DEPT_MANAGER"]} />
          }
        >
          <Route element={<MainLayout />}>

            <Route
              path="/department-manager/dashboard"
              element={<DepartmentManagerDashboard />}
            />

            <Route
              path="/department-manager/kra-goals"
              element={<KraAssignments />}
            />

            <Route
              path="/department-manager/appraisals"
              element={<EmployeeAppraisals />}
            />

          </Route>
        </Route>


        {/* ================= INTERVIEWER ROUTES ================= */}

        <Route
          element={
            <ProtectedRoute allowedRoles={["INTERVIEWER"]} />
          }
        >
          <Route element={<MainLayout />}>

            <Route
              path="/interviewer/dashboard"
              element={<InterviewerDashboard />}
            />

            <Route
              path="/interviewer/kra-goals"
              element={<KraAssignments />}
            />

            <Route
              path="/interviewer/appraisals"
              element={<EmployeeAppraisals />}
            />

          </Route>
        </Route>


        {/* ================= EMPLOYEE ROUTES ================= */}

        <Route
          element={
            <ProtectedRoute allowedRoles={["EMPLOYEE"]} />
          }
        >
          <Route element={<MainLayout />}>

            <Route
              path="/employee/dashboard"
              element={<EmployeeDashboard />}
            />

            <Route
              path="/employee/kra-goals"
              element={<KraAssignments />}
            />

            <Route
              path="/employee/appraisals"
              element={<EmployeeAppraisals />}
            />

          </Route>
        </Route>


        {/* ================= UNAUTHORIZED ================= */}

        <Route
          path="/unauthorized"
          element={
            <div style={{ padding: "40px", textAlign: "center" }}>
              <h2>Access Denied</h2>
              <p>
                You do not have permission to access this page.
              </p>
            </div>
          }
        />


        {/* ================= INVALID ROUTES ================= */}

        <Route
          path="*"
          element={<Navigate to="/login" replace />}
        />

      </Routes>
    </BrowserRouter>
  );
}

export default Router;
