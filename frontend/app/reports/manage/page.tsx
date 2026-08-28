"use client";

import Link from "next/link";
import { createPortal } from "react-dom";
import { useEffect, useState } from "react";

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

type Company = {
  id: number;
  name: string;
};

type ReportRecord = {
  id: number;
  company_id: number;
  company_name: string | null;
  report_name: string;
  period: string;
  due_date: string | null;
  status: string;
  notes: string | null;
  completed_at: string | null;
  created_at: string;
};

export default function ManageReportsPage() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [records, setRecords] = useState<ReportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<ReportRecord | null>(null);
  const [canManageReports, setCanManageReports] = useState(false);
  const [updatingIds, setUpdatingIds] = useState<number[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [completedOpen, setCompletedOpen] = useState(false);
  const [form, setForm] = useState({
    company_id: "",
    report_name: "",
    period: "",
    due_date: "",
    status: "Not started",
    notes: "",
  });

  useEffect(() => {
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token) {
      window.location.replace("/login");
      return;
    }

    async function loadData() {
      try {
        setLoading(true);
        setError(null);

        const meResponse = await fetch(`${apiBaseUrl}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!meResponse.ok) {
          throw new Error("Session expired");
        }

        const me: { role: string } = await meResponse.json();
        const allowed = me.role === "admin" || me.role === "manager";
        setCanManageReports(allowed);

        if (!allowed) {
          setCompanies([]);
          setRecords([]);
          return;
        }

        const [companiesResponse, recordsResponse] = await Promise.all([
          fetch(`${apiBaseUrl}/companies`, { headers: { Authorization: `Bearer ${token}` } }),
          fetch(`${apiBaseUrl}/reports`, { headers: { Authorization: `Bearer ${token}` } }),
        ]);

        if (!companiesResponse.ok) {
          throw new Error("Unable to load companies");
        }

        if (!recordsResponse.ok) {
          throw new Error("Unable to load report records");
        }

        setCompanies((await companiesResponse.json()) as Company[]);
        setRecords((await recordsResponse.json()) as ReportRecord[]);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Unable to load report records");
      } finally {
        setLoading(false);
      }
    }

    void loadData();
  }, []);

  async function handleCreateRecord(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token || !form.company_id) {
      return;
    }

    try {
      setSaving(true);
      setError(null);

      const response = await fetch(`${apiBaseUrl}/reports`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          company_id: Number(form.company_id),
          report_name: form.report_name.trim(),
          period: form.period.trim(),
          due_date: form.due_date || null,
          status: form.status,
          notes: form.notes.trim() || null,
        }),
      });

      if (!response.ok) {
        const payload: { detail?: string } = await response.json().catch(() => ({}));
        throw new Error(payload.detail ?? "Unable to create report record");
      }

      const createdRecord: ReportRecord = await response.json();
      setRecords((current) => [createdRecord, ...current]);
      setForm({
        company_id: form.company_id,
        report_name: "",
        period: "",
        due_date: "",
        status: "Not started",
        notes: "",
      });
      setCreateOpen(false);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Unable to create report record");
    } finally {
      setSaving(false);
    }
  }

  function openCreateModal() {
    setEditingRecord(null);
    setForm({ company_id: "", report_name: "", period: "", due_date: "", status: "Not started", notes: "" });
    setCreateOpen(true);
  }

  function openEditModal(record: ReportRecord) {
    setEditingRecord(record);
    setForm({
      company_id: String(record.company_id),
      report_name: record.report_name,
      period: record.period,
      due_date: record.due_date ?? "",
      status: record.status,
      notes: record.notes ?? "",
    });
    setCreateOpen(true);
  }

  async function handleSaveRecord(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingRecord) {
      await handleCreateRecord(event);
      return;
    }

    const token = window.localStorage.getItem("simplify_access_token");
    if (!token || !form.company_id) return;
    try {
      setSaving(true);
      setError(null);
      const response = await fetch(`${apiBaseUrl}/reports/${editingRecord.id}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          company_id: Number(form.company_id),
          report_name: form.report_name.trim(),
          period: form.period.trim(),
          due_date: form.due_date || null,
          status: form.status,
          notes: form.notes.trim() || null,
        }),
      });
      if (!response.ok) {
        const payload: { detail?: string } = await response.json().catch(() => ({}));
        throw new Error(payload.detail ?? "Unable to update report record");
      }
      const updatedRecord: ReportRecord = await response.json();
      setRecords((current) => current.map((record) => (record.id === updatedRecord.id ? updatedRecord : record)));
      setCreateOpen(false);
      setEditingRecord(null);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Unable to update report record");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteFromModal() {
    if (!editingRecord || !window.confirm("Delete this filing record? This cannot be undone.")) return;
    if (await handleDeleteRecord(editingRecord.id)) {
      setCreateOpen(false);
      setEditingRecord(null);
    }
  }

  async function handleStatusUpdate(record: ReportRecord, nextStatus: string) {
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token) {
      return;
    }

    try {
      setUpdatingIds((current) => [...current, record.id]);
      setError(null);

      const response = await fetch(`${apiBaseUrl}/reports/${record.id}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status: nextStatus,
          notes: record.notes,
          due_date: record.due_date,
        }),
      });

      if (!response.ok) {
        const payload: { detail?: string } = await response.json().catch(() => ({}));
        throw new Error(payload.detail ?? "Unable to update report record");
      }

      const updatedRecord: ReportRecord = await response.json();
      setRecords((current) => current.map((item) => (item.id === record.id ? updatedRecord : item)));
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Unable to update report record");
    } finally {
      setUpdatingIds((current) => current.filter((id) => id !== record.id));
    }
  }

  async function handleDeleteRecord(recordId: number) {
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token) {
      return false;
    }

    try {
      setUpdatingIds((current) => [...current, recordId]);
      setError(null);

      const response = await fetch(`${apiBaseUrl}/reports/${recordId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        const payload: { detail?: string } = await response.json().catch(() => ({}));
        throw new Error(payload.detail ?? "Unable to delete report record");
      }

      setRecords((current) => current.filter((record) => record.id !== recordId));
      return true;
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Unable to delete report record");
      return false;
    } finally {
      setUpdatingIds((current) => current.filter((id) => id !== recordId));
    }
  }

  const filteredRecords = [...records]
    .filter((record) => {
      const matchesCompany = selectedCompanyId === "all" || String(record.company_id) === selectedCompanyId;
      const matchesStatus = selectedStatus === "all" || record.status === selectedStatus;
      return matchesCompany && matchesStatus;
    })
    .sort((left, right) => {
      const leftValue = left.due_date ?? "9999-12-31";
      const rightValue = right.due_date ?? "9999-12-31";
      return leftValue.localeCompare(rightValue) || left.report_name.localeCompare(right.report_name);
    });

  const upcomingRecords = filteredRecords.filter((record) => record.status !== "Completed");
  const completedRecords = filteredRecords.filter((record) => record.status === "Completed");

  const getStatusClassName = (status: string) => {
    switch (status) {
      case "Completed":
        return "status-pill status-completed";
      case "In progress":
        return "status-pill status-progress";
      case "Overdue":
        return "status-pill status-overdue";
      case "Deferred":
        return "status-pill status-deferred";
      default:
        return "status-pill status-not-started";
    }
  };

  function renderRecordsTable(tableRecords: ReportRecord[]) {
    return (
      <div className="table-only" style={{ overflowX: "auto", marginTop: 0 }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Company</th>
              <th>Report</th>
              <th>Period</th>
              <th>Due date</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {tableRecords.map((record) => (
              <tr key={record.id}>
                <td>
                  <Link className="table-company-link" href={`/companies/${record.company_id}`}>
                    {record.company_name ?? record.company_id}
                  </Link>
                </td>
                <td>{record.report_name}</td>
                <td>{record.period}</td>
                <td>{record.due_date ?? "—"}</td>
                <td>
                  <select
                    value={record.status}
                    onChange={(event) => handleStatusUpdate(record, event.target.value)}
                    disabled={updatingIds.includes(record.id)}
                    className={getStatusClassName(record.status)}
                  >
                    <option value="Not started">Not started</option>
                    <option value="In progress">In progress</option>
                    <option value="Completed">Completed</option>
                    <option value="Overdue">Overdue</option>
                    <option value="Deferred">Deferred</option>
                  </select>
                </td>
                <td>
                  <button
                    type="button"
                    className="button-secondary table-action-button"
                    onClick={() => openEditModal(record)}
                    disabled={updatingIds.includes(record.id)}
                  >
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  function renderRecordsMobile(tableRecords: ReportRecord[]) {
    return (
      <div className="mobile-only" style={{ marginTop: 0 }}>
        <div className="mobile-record-list">
          {tableRecords.map((record) => (
            <article key={record.id} className="panel card mobile-record-card">
              <h3>{record.report_name}</h3>
              <p>
                Company:{" "}
                <Link className="table-company-link" href={`/companies/${record.company_id}`}>
                  {record.company_name ?? record.company_id}
                </Link>
              </p>
              <p>Period: {record.period}</p>
              <p>Due date: {record.due_date ?? "-"}</p>
              <label className="field" style={{ marginBottom: 8 }}>
                <span>Status</span>
                <select
                  value={record.status}
                  onChange={(event) => handleStatusUpdate(record, event.target.value)}
                  disabled={updatingIds.includes(record.id)}
                  className={getStatusClassName(record.status)}
                >
                  <option value="Not started">Not started</option>
                  <option value="In progress">In progress</option>
                  <option value="Completed">Completed</option>
                  <option value="Overdue">Overdue</option>
                  <option value="Deferred">Deferred</option>
                </select>
              </label>
              <p>Filing notes: {record.notes ?? "None"}</p>
              <p>Completed: {record.completed_at ?? "-"}</p>
              <button
                type="button"
                className="button-secondary table-action-button"
                onClick={() => openEditModal(record)}
                disabled={updatingIds.includes(record.id)}
              >
                Edit
              </button>
            </article>
          ))}
        </div>
      </div>
    );
  }

  return (
    <main className="page-shell">
      <div className="frame">
        <section className="panel hero-main">
          <div className="eyebrow">Manage Reports</div>
          <h1 style={{ fontSize: "clamp(2.1rem, 4vw, 3.3rem)" }}>Track each filing cycle for every client company.</h1>
          <p className="lede">
            Create a separate filing record for each annual, quarterly, or special filing. Completed records remain in history and the next cycle can be added separately.
          </p>
          <div className="actions">
            <Link className="button-secondary" href="/dashboard">
              Back to dashboard
            </Link>
            <Link className="button-secondary" href="/companies/manage">
              Manage Companies
            </Link>
            {canManageReports ? (
              <button className="button" type="button" onClick={openCreateModal}>
                New Filing Record
              </button>
            ) : null}
          </div>
        </section>

        {error ? <p className="hint" style={{ color: "#a33", marginTop: 20 }}>{error}</p> : null}

        {canManageReports && createOpen && typeof document !== "undefined"
          ? createPortal(
              <div
                role="dialog"
                aria-modal="true"
                aria-label={editingRecord ? "Edit filing record" : "Create filing record"}
                className="modal-overlay"
                onClick={() => setCreateOpen(false)}
                style={{ padding: 20 }}
              >
                <section
                  className="panel manage-entity-modal"
                  onClick={(event) => event.stopPropagation()}
                >
                  <div className="eyebrow">{editingRecord ? "Edit filing record" : "New filing record"}</div>
                  <h3 style={{ marginBottom: 12 }}>{editingRecord ? "Edit filing record" : "Create filing record"}</h3>
                  <form onSubmit={handleSaveRecord} style={{ display: "grid", gap: 12 }}>
                    <div className="section-grid" style={{ marginTop: 0 }}>
                      <label className="field" style={{ marginBottom: 0 }}>
                        <span>Company</span>
                        <select value={form.company_id} onChange={(event) => setForm((current) => ({ ...current, company_id: event.target.value }))}>
                          <option value="">Select a company</option>
                          {companies.map((company) => (
                            <option key={company.id} value={company.id}>
                              {company.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="field" style={{ marginBottom: 0 }}>
                        <span>Report name</span>
                        <input value={form.report_name} onChange={(event) => setForm((current) => ({ ...current, report_name: event.target.value }))} />
                      </label>
                      <label className="field" style={{ marginBottom: 0 }}>
                        <span>Period</span>
                        <input value={form.period} onChange={(event) => setForm((current) => ({ ...current, period: event.target.value }))} placeholder="2025, Q2 2026, 2026-01" />
                      </label>
                      <label className="field" style={{ marginBottom: 0 }}>
                        <span>Due date</span>
                        <input type="date" value={form.due_date} onChange={(event) => setForm((current) => ({ ...current, due_date: event.target.value }))} />
                      </label>
                      <label className="field" style={{ marginBottom: 0 }}>
                        <span>Status</span>
                        <select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}>
                          <option value="Not started">Not started</option>
                          <option value="In progress">In progress</option>
                          <option value="Completed">Completed</option>
                          <option value="Overdue">Overdue</option>
                          <option value="Deferred">Deferred</option>
                        </select>
                      </label>
                      <label className="field" style={{ marginBottom: 0, gridColumn: "1 / -1" }}>
                        <span>Filing notes</span>
                        <textarea rows={3} value={form.notes} onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))} />
                      </label>
                    </div>
                    <div className="actions manage-entity-modal-actions">
                      <button className="button-secondary" type="button" onClick={() => setCreateOpen(false)}>
                        Cancel
                      </button>
                      {editingRecord ? (
                        <button className="button-secondary" type="button" onClick={() => void handleDeleteFromModal()} disabled={saving || updatingIds.includes(editingRecord.id)}>
                          Delete
                        </button>
                      ) : null}
                      <button className="button" type="submit" disabled={saving || !form.company_id}>
                        {saving ? (editingRecord ? "Saving..." : "Creating...") : editingRecord ? "Save changes" : "Create filing record"}
                      </button>
                    </div>
                  </form>
                </section>
              </div>,
              document.body,
            )
          : null}

        {!canManageReports && !loading ? (
          <section className="panel" style={{ marginTop: 24, padding: 24 }}>
            <p className="lede">Only admins and managers can create or manage filing obligations.</p>
          </section>
        ) : null}

        {canManageReports ? (
          <>
            <section className="panel" style={{ marginTop: 24, padding: 24 }}>
              <div className="eyebrow">Upcoming filings</div>
              {loading ? <p className="lede">Loading report records...</p> : null}
              {!loading && records.length === 0 ? <p className="lede">No filing records yet.</p> : null}
              {records.length > 0 ? (
                <>
                  <div className="section-grid" style={{ margin: "16px 0 20px" }}>
                    <label className="field" style={{ marginBottom: 0 }}>
                      <span>Filter by company</span>
                      <select value={selectedCompanyId} onChange={(event) => setSelectedCompanyId(event.target.value)}>
                        <option value="all">All companies</option>
                        {companies.map((company) => (
                          <option key={company.id} value={String(company.id)}>
                            {company.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field" style={{ marginBottom: 0 }}>
                      <span>Filter by status</span>
                      <select value={selectedStatus} onChange={(event) => setSelectedStatus(event.target.value)}>
                        <option value="all">All statuses</option>
                        <option value="Not started">Not started</option>
                        <option value="In progress">In progress</option>
                        <option value="Completed">Completed</option>
                        <option value="Overdue">Overdue</option>
                        <option value="Deferred">Deferred</option>
                      </select>
                    </label>
                  </div>

                  {upcomingRecords.length > 0 ? (
                    <>
                      {renderRecordsTable(upcomingRecords)}
                      {renderRecordsMobile(upcomingRecords)}
                    </>
                  ) : <p className="lede">No upcoming filings match the current filters.</p>}
                </>
              ) : null}
            </section>
            <section className="panel" style={{ marginTop: 24, padding: 24 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
                <div>
                  <div className="eyebrow">Completed filings</div>
                  <p className="hint" style={{ margin: "6px 0 0" }}>
                    {completedRecords.length === 0 ? "No completed filings match the current filters." : `${completedRecords.length} completed filing${completedRecords.length === 1 ? "" : "s"}`}
                  </p>
                </div>
                {completedRecords.length > 0 ? (
                  <button className="button-secondary" type="button" onClick={() => setCompletedOpen((open) => !open)} aria-expanded={completedOpen}>
                    {completedOpen ? "Hide completed filings" : "Show completed filings"}
                  </button>
                ) : null}
              </div>
              {completedOpen && completedRecords.length > 0 ? (
                <div style={{ marginTop: 20 }}>
                  {renderRecordsTable(completedRecords)}
                  {renderRecordsMobile(completedRecords)}
                </div>
              ) : null}
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
