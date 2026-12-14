
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { ClipboardList } from "lucide-react";

import page from "../../job-opening/pages/JobOpeningDashboard.module.css";
import table from "../../job-opening/components/JobOpeningTable.module.css";
import CreateRequisition from "../components/CreateRequisition";

import {
  fetchRequisitions,
  reviewRequisition,
} from "../../job-opening/services/jobOpeningApi";

import { formatDate, formatLabel } from "../../job-opening/jobUtils";

const STATUS_CLASS = {
  PENDING_HR_APPROVAL: "draft",
  APPROVED: "active",
  DECLINED: "pending",
};

function RequisitionDashboard() {
  const user = useSelector((state) => state.auth.user);
  const isHrAdmin = user?.roleCode === "HR_ADMIN";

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
          setError(
            err.response?.data?.message ||
              err.response?.data?.error ||
              err.message ||
              "Unable to load requisitions"
          );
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
  // APPROVE / DECLINE REQUISITION
  // =====================================================

  const handleReview = async (req, decision) => {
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
      await reviewRequisition(req.id, body);

      setNotice(
        `${req.requisition_code} ${decision.toLowerCase()}.`
      );

      load();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          err.message ||
          "Unable to review requisition"
      );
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

                {isHrAdmin && <th>Actions</th>}
              </tr>
            </thead>

            <tbody>
              {loading && (
                <tr>
                  <td colSpan={10}>
                    Loading requisitions...
                  </td>
                </tr>
              )}

              {!loading && requisitions.length === 0 && (
                <tr>
                  <td colSpan={10}>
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

                    {isHrAdmin && (
                      <td>
                        {r.status === "PENDING_HR_APPROVAL" ? (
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
                                handleReview(r, "APPROVED")
                              }
                            >
                              Approve
                            </button>

                            <button
                              type="button"
                              className={`${table.status} ${table.pending}`}
                              style={{
                                border: 0,
                                cursor: "pointer",
                              }}
                              disabled={busyId === r.id}
                              onClick={() =>
                                handleReview(r, "DECLINED")
                              }
                            >
                              Decline
                            </button>
                          </div>
                        ) : (
                          <span style={{ color: "#8592a6" }}>
                            {r.reviewed_by_name
                              ? `by ${r.reviewed_by_name}`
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
          isHrAdmin={false}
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
