"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { formatPhoneNumber } from "../lib/formatters";

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

type Company = {
  id: number;
  name: string;
  corporation_number: string | null;
  status: string;
  industry: string | null;
  contact_phone: string | null;
  client: { id: number; name: string; contact_phone: string | null } | null;
};

export default function DashboardPage() {
  const router = useRouter();
  const [label, setLabel] = useState("Loading session...");
  const [role, setRole] = useState<string | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loadingCompanies, setLoadingCompanies] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token) {
      router.replace("/login");
      return;
    }

    async function loadSessionAndCompanies() {
      setLoadingCompanies(true);
      setError(null);

      try {
        const meResponse = await fetch(`${apiBaseUrl}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!meResponse.ok) {
          throw new Error("Session expired");
        }

        const me: { username: string; role: string } = await meResponse.json();
        setLabel(`Signed in as ${me.username}`);
        setRole(me.role);

        const companiesResponse = await fetch(`${apiBaseUrl}/companies`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!companiesResponse.ok) {
          throw new Error("Unable to load companies");
        }

        const companyList: Company[] = await companiesResponse.json();
        setCompanies(companyList);
      } catch (sessionError) {
        window.localStorage.removeItem("simplify_access_token");
        window.localStorage.removeItem("simplify_username");
        setError(sessionError instanceof Error ? sessionError.message : "Unable to load dashboard");
        router.replace("/login");
      } finally {
        setLoadingCompanies(false);
      }
    }

    void loadSessionAndCompanies();
  }, [router]);

  return (
    <main className="page-shell">
      <div className="frame">
        <section className="panel hero-main">
          <div className="eyebrow">Dashboard shell</div>
          <h1 style={{ fontSize: "clamp(2.1rem, 4vw, 3.3rem)" }}>Role-specific views will plug into this shell.</h1>
          <p className="lede" style={{ marginBottom: 12 }}>
            {label}
            {role ? ` Role: ${role}` : ""}
          </p>
          <p className="lede">
            Use the management pages to create, edit, and remove clients or companies. New companies must be linked
            to an existing client.
          </p>
          {role === "admin" ? (
            <div className="actions">
              <Link className="button" href="/clients/manage">
                Manage Clients
              </Link>
              <Link className="button" href="/companies/manage">
                Manage Companies
              </Link>
              <Link className="button" href="/references">
                References
              </Link>
              <Link className="button" href="/learning">
                Learning
              </Link>
            </div>
          ) : null}
        </section>

        <section className="panel" style={{ marginTop: 24, padding: 24 }}>
          <div className="eyebrow">Accessible data</div>
          {error ? <p className="hint" style={{ color: "#a33" }}>{error}</p> : null}
          {loadingCompanies ? <p className="lede">Loading companies...</p> : null}
          {!loadingCompanies && role === "admin" && companies.length === 0 ? <p className="lede">No companies have been created yet.</p> : null}
          {!loadingCompanies && role !== "admin" && companies.length === 0 ? <p className="lede">No companies are currently assigned to this account.</p> : null}

          <div className="table-only" style={{ overflowX: "auto", marginTop: 0 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Client</th>
                  <th>Client Phone</th>
                </tr>
              </thead>
              <tbody>
                {companies.map((company) => (
                  <tr key={company.id}>
                    <td>
                      <Link className="table-company-link" href={`/companies/${company.id}`}>
                        {company.name}
                      </Link>
                    </td>
                    <td>
                      {company.client ? (
                        <Link className="table-company-link" href={`/clients/${company.client.id}`}>
                          {company.client.name}
                        </Link>
                      ) : (
                        "Unknown client"
                      )}
                    </td>
                    <td>{formatPhoneNumber(company.client?.contact_phone)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mobile-only" style={{ marginTop: 0 }}>
            <div className="mobile-record-list">
              {companies.map((company) => (
                <article key={company.id} className="panel card mobile-record-card">
                  <h3>
                    <Link className="table-company-link" href={`/companies/${company.id}`}>
                      {company.name}
                    </Link>
                  </h3>
                  <p>Corporation number: {company.corporation_number ?? "Not set"}</p>
                  <p>Status: {company.status}</p>
                  <p>Industry: {company.industry ?? "Industry not set"}</p>
                  <p>
                    Client:{" "}
                    {company.client ? (
                      <Link className="table-company-link" href={`/clients/${company.client.id}`}>
                        {company.client.name}
                      </Link>
                    ) : (
                      "Unknown client"
                    )}
                  </p>
                  <p>Client phone: {formatPhoneNumber(company.client?.contact_phone)}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}