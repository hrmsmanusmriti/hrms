import { useEffect, useMemo, useState } from "react";
import { BarChart3, Pencil, Plus, Trash2, ToggleLeft, ToggleRight } from "lucide-react";

import page from "../../job-opening/pages/JobOpeningDashboard.module.css";
import table from "../../job-opening/components/JobOpeningTable.module.css";
import KraForm from "../components/KraForm";

const STORAGE_KEY = "hrms_performance_kras_v1";

const seedKras = [
  {
    id: 1,
    kraCode: "KRA-001",
    title: "Recruitment Turnaround Time",
    description: "Reduce average time-to-hire for approved requisitions.",
    department: "Human Resources",
    designation: "HR Executive",
    weightage: 20,
    metric: "Average time-to-hire <= 30 days",
    status: "ACTIVE",
    createdAt: "2026-12-01",
  },
  {
    id: 2,
    kraCode: "KRA-002",
    title: "Quality of Hire",
    description: "Ensure new hires meet performance expectations post-joining.",
    department: "Human Resources",
    designation: "HR Manager",
    weightage: 25,
    metric: ">= 80% new hires rated satisfactory after 90 days",
    status: "ACTIVE",
    createdAt: "2026-12-01",
  },
  {
    id: 3,
    kraCode: "KRA-003",
    title: "Employee Engagement",
    description: "Drive engagement initiatives and participation across teams.",
    department: "Human Resources",
    designation: "HR Business Partner",
    weightage: 15,
    metric: ">= 75% participation in quarterly engagement activities",
    status: "INACTIVE",
    createdAt: "2026-12-02",
  },
];

function loadKras() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seedKras));
      return seedKras;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : seedKras;
  } catch {
    return seedKras;
  }
}

function saveKras(kras) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(kras));
}

function nextKraCode(kras) {
  const maxNum = kras.reduce((max, kra) => {
    const match = String(kra.kraCode || "").match(/(\d+)/);
    const num = match ? Number(match[1]) : 0;
    return num > max ? num : max;
  }, 0);
  return `KRA-${String(maxNum + 1).padStart(3, "0")}`;
}

function PerformanceDashboard() {
  const [kras, setKras] = useState(() => loadKras());
  const [filters, setFilters] = useState({ status: "", search: "" });
  const [showForm, setShowForm] = useState(false);
  const [editingKra, setEditingKra] = useState(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    saveKras(kras);
  }, [kras]);

  const filteredKras = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return kras.filter((kra) => {
      const matchesStatus = !filters.status || kra.status === filters.status;
      const matchesSearch =
        !q ||
        [kra.kraCode, kra.title, kra.department, kra.designation, kra.metric]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(q));
      return matchesStatus && matchesSearch;
    });
  }, [kras, filters]);

  const stats = useMemo(() => {
    const total = kras.length;
    const active = kras.filter((k) => k.status === "ACTIVE").length;
    const inactive = total - active;
    const totalWeightage = kras
      .filter((k) => k.status === "ACTIVE")
      .reduce((sum, k) => sum + Number(k.weightage || 0), 0);
    return { total, active, inactive, totalWeightage };
  }, [kras]);

  const openCreate = () => {
    setEditingKra(null);
    setError("");
    setShowForm(true);
  };

  const openEdit = (kra) => {
    setEditingKra(kra);
    setError("");
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingKra(null);
  };

  const handleSave = (payload) => {
    setError("");
    setNotice("");

    const title = payload.title.trim();
    if (!title) {
      setError("KRA title is required.");
      return;
    }
    const weightage = Number(payload.weightage);
    if (Number.isNaN(weightage) || weightage < 0 || weightage > 100) {
      setError("Weightage must be a number between 0 and 100.");
      return;
    }

    if (editingKra) {
      setKras((prev) =>
        prev.map((kra) =>
          kra.id === editingKra.id
            ? {
                ...kra,
                ...payload,
                title,
                weightage,
                updatedAt: new Date().toISOString().slice(0, 10),
              }
            : kra,
        ),
      );
      setNotice(`KRA ${editingKra.kraCode} updated.`);
    } else {
      const newKra = {
        id: Date.now(),
        kraCode: nextKraCode(kras),
        ...payload,
        title,
        weightage,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setKras((prev) => [newKra, ...prev]);
      setNotice(`KRA ${newKra.kraCode} created.`);
    }

    closeForm();
  };

  const handleDelete = (kra) => {
    const ok = window.confirm(`Delete ${kra.kraCode} - ${kra.title}?`);
    if (!ok) return;
    setKras((prev) => prev.filter((item) => item.id !== kra.id));
    setNotice(`KRA ${kra.kraCode} deleted.`);
  };

  const handleToggleStatus = (kra) => {
    setKras((prev) =>
      prev.map((item) =>
        item.id === kra.id
          ? { ...item, status: item.status === "ACTIVE" ? "INACTIVE" : "ACTIVE" }
          : item,
      ),
    );
  };

  return (
    <main className={page.dashboard}>
      <header className={page.heading}>
        <div>
          <h1>
            <BarChart3 size={30} />
            Performance - KRA Master
          </h1>
          <p>Define and manage Key Result Areas for HR performance tracking.</p>
        </div>

        <button className={page.createButton} onClick={openCreate}>
          <Plus size={18} />
          Create KRA
        </button>
      </header>

      {error && <p className={page.errorBanner}>{error}</p>}
      {notice && <p className={page.successBanner}>{notice}</p>}

      <section
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: 16,
          marginBottom: 20,
        }}
      >
        {[
          { label: "Total KRAs", value: stats.total },
          { label: "Active KRAs", value: stats.active },
          { label: "Inactive KRAs", value: stats.inactive },
          { label: "Active Weightage", value: `${stats.totalWeightage}%` },
        ].map((card) => (
          <div
            key={card.label}
            style={{
              background: "#fff",
              border: "1px solid #e6ebf2",
              borderRadius: 14,
              padding: "16px 18px",
            }}
          >
            <div style={{ color: "#6b7a90", fontSize: 13, marginBottom: 6 }}>
              {card.label}
            </div>
            <div style={{ color: "#1f2a3a", fontSize: 24, fontWeight: 700 }}>
              {card.value}
            </div>
          </div>
        ))}
      </section>

      <section className={table.tablePanel}>
        <div className={table.panelHeader}>
          <h3>KRA Master ({filteredKras.length})</h3>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input
              type="text"
              placeholder="Search KRA..."
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              style={{
                border: "1px solid #d9e1ea",
                borderRadius: 8,
                padding: "8px 10px",
                minWidth: 220,
              }}
            />

            <select
              value={filters.status}
              onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
              style={{ border: "1px solid #d9e1ea", borderRadius: 8, padding: "8px 10px" }}
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
        </div>

        <div className={table.tableScroll}>
          <table>
            <thead>
              <tr>
                <th>KRA Code</th>
                <th>Title</th>
                <th>Department</th>
                <th>Designation</th>
                <th>Weightage</th>
                <th>KPI / Metric</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredKras.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ color: "#6b7a90", padding: 20 }}>
                    No KRAs found. Create one to get started.
                  </td>
                </tr>
              )}

              {filteredKras.map((kra) => (
                <tr key={kra.id}>
                  <td>
                    <strong>{kra.kraCode}</strong>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600, color: "#1f2a3a" }}>{kra.title}</div>
                    {kra.description ? (
                      <div style={{ color: "#6b7a90", fontSize: 12, marginTop: 4, maxWidth: 320 }}>
                        {kra.description}
                      </div>
                    ) : null}
                  </td>
                  <td>{kra.department || "-"}</td>
                  <td>{kra.designation || "-"}</td>
                  <td>{Number(kra.weightage || 0)}%</td>
                  <td style={{ maxWidth: 260 }}>{kra.metric || "-"}</td>
                  <td>
                    <span
                      className={`${table.status} ${kra.status === "ACTIVE" ? table.active : table.pending}`}
                    >
                      {kra.status === "ACTIVE" ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <button
                        type="button"
                        title={kra.status === "ACTIVE" ? "Deactivate" : "Activate"}
                        onClick={() => handleToggleStatus(kra)}
                        style={{
                          border: "1px solid #d9e1ea",
                          background: "#fff",
                          borderRadius: 8,
                          padding: "6px 8px",
                          cursor: "pointer",
                          color: "#42526b",
                        }}
                      >
                        {kra.status === "ACTIVE" ? <ToggleRight size={16} /> : <ToggleLeft size={16} />}
                      </button>
                      <button
                        type="button"
                        title="Edit"
                        onClick={() => openEdit(kra)}
                        style={{
                          border: "1px solid #d9e1ea",
                          background: "#fff",
                          borderRadius: 8,
                          padding: "6px 8px",
                          cursor: "pointer",
                          color: "#42526b",
                        }}
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        type="button"
                        title="Delete"
                        onClick={() => handleDelete(kra)}
                        style={{
                          border: "1px solid #f2caca",
                          background: "#fff8f8",
                          borderRadius: 8,
                          padding: "6px 8px",
                          cursor: "pointer",
                          color: "#c0392b",
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {showForm && (
        <KraForm
          initialValue={editingKra}
          onClose={closeForm}
          onSave={handleSave}
        />
      )}
    </main>
  );
}

export default PerformanceDashboard;
