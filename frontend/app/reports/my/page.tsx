"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { formatDate } from "../../lib/formatters";

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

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

export default function MyFilingsPage() {
  const [role, setRole] = useState<string | null>(null);
  const [records, setRecords] = useState<ReportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token) {
      window.location.replace("/login");
      return;
    }

    async function loadRecords() {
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
        setRole(me.role);

        if (me.role !== "user") {
          setRecords([]);
          return;
        }

        const recordsResponse = await fetch(`${apiBaseUrl}/reports/my`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!recordsResponse.ok) {
          throw new Error("Unable to load your filings");
        }

        const reportRecords: ReportRecord[] = await recordsResponse.json();
        setRecords(reportRecords);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Unable to load your filings");
      } finally {
        setLoading(false);
      }
    }

    void loadRecords();
  }, []);

  const sortedRecords = useMemo(() => {
    return [...records].sort((left, right) => {
      const leftDue = left.due_date ?? "9999-12-31";
      const rightDue = right.due_date ?? "9999-12-31";
      return leftDue.localeCompare(rightDue) || left.report_name.localeCompare(right.report_name);
    });
  }, [records]);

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
          <div className="eyebrow">My Filings</div>
          <h1 style={{ fontSize: "clamp(2.1rem, 4vw, 3.3rem)" }}>View filing records for your companies.</h1>
          <p className="lede">This page is read-only. Contact your administrator if anything looks incorrect.</p>
          <div className="actions">
            <Link className="button-secondary" href="/dashboard">
              Back to dashboard
            </Link>
          </div>
        </section>

        {error ? <p className="hint" style={{ color: "#a33", marginTop: 20 }}>{error}</p> : null}

        {role !== null && role !== "user" ? (
          <section className="panel" style={{ marginTop: 24, padding: 24 }}>
            <p className="lede">This page is available only for client user accounts.</p>
          </section>
        ) : null}

        <section className="panel" style={{ marginTop: 24, padding: 24 }}>
          <div className="eyebrow">Your report records</div>
          {loading ? <p className="lede">Loading filings...</p> : null}
          {!loading && sortedRecords.length === 0 && role === "user" ? <p className="lede">No filing records have been assigned yet.</p> : null}

          {sortedRecords.length > 0 ? (
            <>
              <div className="table-only" style={{ overflowX: "auto", marginTop: 0 }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Company</th>
                      <th>Report</th>
                      <th>Period</th>
                      <th>Due date</th>
                      <th>Status</th>
                      <th>Filing notes</th>
                      <th>Completed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedRecords.map((record) => (
                      <tr key={record.id}>
                        <td>{record.company_name ?? record.company_id}</td>
                        <td>{record.report_name}</td>
                        <td>{record.period}</td>
                        <td>{formatDate(record.due_date)}</td>
                        <td>
                          <span className={getStatusClassName(record.status)}>{record.status}</span>
                        </td>
                        <td>{record.notes ?? "—"}</td>
                        <td>{formatDate(record.completed_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mobile-only" style={{ marginTop: 0 }}>
                <div className="mobile-record-list">
                  {sortedRecords.map((record) => (
                    <article key={record.id} className="panel card mobile-record-card">
                      <h3>{record.report_name}</h3>
                      <p>Company: {record.company_name ?? record.company_id}</p>
                      <p>Period: {record.period}</p>
                      <p>Due date: {formatDate(record.due_date)}</p>
                      <p>Status: {record.status}</p>
                      <p>Filing notes: {record.notes ?? "None"}</p>
                      <p>Completed: {formatDate(record.completed_at)}</p>
                    </article>
                  ))}
                </div>
              </div>
            </>
          ) : null}
        </section>
      </div>
    </main>
  );
}
