"use client";

import Link from "next/link";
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
  const [canManageReports, setCanManageReports] = useState(false);
  const [updatingIds, setUpdatingIds] = useState<number[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");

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
      return;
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
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Unable to delete report record");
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
          </div>
        </section>

        {error ? <p className="hint" style={{ color: "#a33", marginTop: 20 }}>{error}</p> : null}

        {!canManageReports && !loading ? (
          <section className="panel" style={{ marginTop: 24, padding: 24 }}>
            <p className="lede">Only admins and managers can create or manage filing obligations.</p>
          </section>
        ) : null}

        {canManageReports ? (
          <section className="panel" style={{ marginTop: 24, padding: 24 }}>
          <div className="eyebrow">Filing records</div>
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

              <div className="table-only" style={{ overflowX: "auto", marginTop: 0 }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Company</th>
                      <th>Report</th>
                      <th>Period</th>
                      <th>Due date</th>
                      <th>Status</th>
                      <th>Completed</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRecords.map((record) => (
                      <tr key={record.id}>
                        <td>{record.company_name ?? record.company_id}</td>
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
                        <td>{record.completed_at ? new Date(record.completed_at).toLocaleDateString() : "—"}</td>
                        <td>
                          <button
                            type="button"
                            className="button-secondary"
                            onClick={() => void handleDeleteRecord(record.id)}
                            disabled={updatingIds.includes(record.id)}
                            style={{ padding: "8px 12px", fontSize: "0.85rem" }}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : null}
          </section>
        ) : null}
      </div>
    </main>
  );
}
