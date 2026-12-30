
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { ClipboardList } from "lucide-react";

import page from "../../job-opening/pages/JobOpeningDashboard.module.css";
import table from "../../job-opening/components/JobOpeningTable.module.css";
import CreateRequisition from "../components/CreateRequisition";

import {
  adminDecisionRequisition,
  fetchRequisitions,
  hrReviewRequisition,
} from "../../job-opening/services/jobOpeningApi";
import { getApiErrorMessage } from "../../../utils/apiClient";

import { formatDate, formatLabel } from "../../job-opening/jobUtils";

const STATUS_CLASS = {
  PENDING_HR_APPROVAL: "draft",
  PENDING_ADMIN_APPROVAL: "draft",
  APPROVED: "active",
  DECLINED: "closed",
};

function RequisitionDashboard() {
  const user = useSelector((state) => state.auth.user);
  const isHrAdmin = user?.roleCode === "HR_ADMIN";
  const isAdmin = user?.roleCode === "ADMIN";
  const canReviewAny = isHrAdmin || isAdmin;

  const [requisitions, setRequisitions] = useState([]);

  const [filters, setFilters] = useState({
    status: "",
    priority: "",
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // =====================================================
  // FETCH REQUISITIONS
  // =====================================================

  useEffect(() => {
    let cancelled = false;

    fetchRequisitions(filters)
      .then((data) => {
        if (!cancelled) {
          setRequisitions(data);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getApiErrorMessage(err, "Unable to load requisitions"));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [filters, refreshKey]);

  // =====================================================
  // RELOAD DATA
  // =====================================================

  const load = () => {
    setLoading(true);
    setRefreshKey((k) => k + 1);
  };

  // =====================================================
  // CHANGE FILTER
  // =====================================================

  const changeFilter = (key, value) => {
    setLoading(true);
    setFilters((f) => ({
      ...f,
      [key]: value,
    }));
  };

  // =====================================================
  // HR REVIEW / ADMIN DECISION
  // =====================================================

  const handleReview = async (req, stage, decision) => {
    const body = { decision };

    if (decision === "DECLINED") {
      const reason = window.prompt(
        `Reason for declining ${req.requisition_code} (min 5 characters):`
      );

      if (reason === null) return;

      body.decisionReason = reason;
    }

    setBusyId(req.id);
    setError("");
    setNotice("");

    try {
      if (stage === "HR") {
        await hrReviewRequisition(req.id, body);
      } else {
        await adminDecisionRequisition(req.id, body);
      }

      setNotice(
        `${req.requisition_code} ${formatLabel(decision).toLowerCase()}.`
      );

      load();
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to review requisition"));
    } finally {
      setBusyId(null);
    }
  };

  // =====================================================
  // UI
  // =====================================================

  return (
    <main className={page.dashboard}>
      <header className={page.heading}>
        <div>
          <h1>
            <ClipboardList size={30} />
            Manpower Requisitions
          </h1>

          <p>
            Raise, review and approve hiring requests before job openings.
          </p>
        </div>

        {!isHrAdmin && (
          <button
            className={page.createButton}
            onClick={() => setShowForm(true)}
          >
            + Raise Requisition
          </button>
        )}
      </header>

      {error && (
        <p className={page.errorBanner}>
          {error}
        </p>
      )}

      {notice && (
        <p className={page.successBanner}>
          {notice}
        </p>
      )}

      <section className={table.tablePanel}>
        <div className={table.panelHeader}>
          <h3>
            Requisitions ({requisitions.length})
          </h3>

          <div style={{ display: "flex", gap: 8 }}>
            <select
              value={filters.status}
              onChange={(e) =>
                changeFilter("status", e.target.value)
              }
            >
              <option value="">All Statuses</option>

              <option value="PENDING_HR_APPROVAL">
                Pending HR Approval
              </option>

              <option value="PENDING_ADMIN_APPROVAL">
                Pending Admin Approval
              </option>

              <option value="APPROVED">
                Approved
              </option>

              <option value="DECLINED">
                Declined
              </option>
            </select>

            <select
              value={filters.priority}
              onChange={(e) =>
                changeFilter("priority", e.target.value)
              }
            >
              <option value="">All Priorities</option>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="CRITICAL">Critical</option>
            </select>
          </div>
        </div>

        <div className={table.tableScroll}>
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Designation</th>
                <th>Department</th>
                <th>Location</th>
                <th>Headcount</th>
                <th>Priority</th>
                <th>Joining By</th>
                <th>Requested By</th>
                <th>Status</th>

                {canReviewAny && <th>Actions</th>}
              </tr>
            </thead>

            <tbody>
              {loading && (
                <tr>
                  <td colSpan={canReviewAny ? 10 : 9}>
                    Loading requisitions...
                  </td>
                </tr>
              )}

              {!loading && requisitions.length === 0 && (
                <tr>
                  <td colSpan={canReviewAny ? 10 : 9}>
                    No requisitions found.
                  </td>
                </tr>
              )}

              {!loading &&
                requisitions.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.requisition_code}</strong>
                    </td>

                    <td>{r.designation_title}</td>
                    <td>{r.department_name}</td>
                    <td>{r.work_location_name}</td>
                    <td>{r.headcount_requested}</td>
                    <td>{formatLabel(r.priority)}</td>
                    <td>{formatDate(r.target_joining_date)}</td>
                    <td>{r.requested_by_name}</td>

                    <td>
                      <span
                        className={`${table.status} ${
                          table[STATUS_CLASS[r.status]] || ""
                        }`}
                        title={r.decision_reason || ""}
                      >
                        {formatLabel(r.status)}
                      </span>
                    </td>

                    {canReviewAny && (
                      <td>
                        {isHrAdmin && r.status === "PENDING_HR_APPROVAL" ? (
                          <div
                            style={{
                              display: "flex",
                              gap: 6,
                            }}
                          >
                            <button
                              type="button"
                              className={`${table.status} ${table.active}`}
                              style={{
                                border: 0,
                                cursor: "pointer",
                              }}
                              disabled={busyId === r.id}
                              onClick={() =>
                                handleReview(r, "HR", "FORWARD_TO_ADMIN")
                              }
                            >
                              Forward to Admin
                            </button>

                            <button
                              type="button"
                              className={`${table.status} ${table.closed}`}
                              style={{
                                border: 0,
                                cursor: "pointer",
                              }}
                              disabled={busyId === r.id}
                              onClick={() =>
                                handleReview(r, "HR", "DECLINED")
                              }
                            >
                              Decline
                            </button>
                          </div>
                        ) : isAdmin && r.status === "PENDING_ADMIN_APPROVAL" ? (
                          <div
                            style={{
                              display: "flex",
                              gap: 6,
                            }}
                          >
                            <button
                              type="button"
                              className={`${table.status} ${table.active}`}
                              style={{
                                border: 0,
                                cursor: "pointer",
                              }}
                              disabled={busyId === r.id}
                              onClick={() =>
                                handleReview(r, "ADMIN", "APPROVED")
                              }
                            >
                              Approve
                            </button>

                            <button
                              type="button"
                              className={`${table.status} ${table.closed}`}
                              style={{
                                border: 0,
                                cursor: "pointer",
                              }}
                              disabled={busyId === r.id}
                              onClick={() =>
                                handleReview(r, "ADMIN", "DECLINED")
                              }
                            >
                              Decline
                            </button>
                          </div>
                        ) : (
                          <span style={{ color: "#8592a6" }}>
                            {r.approved_by_name
                              ? `Approved by ${r.approved_by_name}`
                              : r.reviewed_by_name
                                ? `HR: ${r.reviewed_by_name}`
                                : "-"}
                          </span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* CREATE REQUISITION */}

      {showForm && !isHrAdmin && (
        <CreateRequisition
          isHrAdmin={isAdmin}
          defaultDepartmentId={user?.departmentId}
          onClose={() => setShowForm(false)}
          onCreated={(created) => {
            setShowForm(false);

            setNotice(
              `Requisition ${
                created?.requisition_code || ""
              } submitted.`
            );

            load();
          }}
        />
      )}
    </main>
  );
}

export default RequisitionDashboard;
