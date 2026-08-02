"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState } from "react";

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

type ReportRequirement = {
  id: number;
  report_name: string;
  authority: string;
  frequency: string;
  is_mandatory: boolean;
  is_active: boolean;
  notes: string | null;
};

type Company = {
  id: number;
  name: string;
  status: string;
  industry: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  address: string | null;
  cra_business_number: string | null;
  revqc_neq_number: string | null;
  revqc_identification_number: string | null;
  report_requirements: ReportRequirement[];
};

type CompanyCreatePayload = {
  name: string;
  status: string;
  industry: string;
  contact_email: string;
  contact_phone: string;
  address: string;
  cra_business_number: string;
  revqc_neq_number: string;
};

type ClientDetail = {
  id: number;
  name: string;
  status: string;
  industry: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  address: string | null;
  companies: Company[];
};

export default function ClientDetailPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const clientId = params.id;
  const [client, setClient] = useState<ClientDetail | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCompanyForm, setShowCompanyForm] = useState(false);
  const [creatingCompany, setCreatingCompany] = useState(false);
  const [newCompany, setNewCompany] = useState<CompanyCreatePayload>({
    name: "",
    status: "Currently Active",
    industry: "",
    contact_email: "",
    contact_phone: "",
    address: "",
    cra_business_number: "",
    revqc_neq_number: "",
  });

  const sortedCompanies = useMemo(() => client?.companies ?? [], [client]);

  useEffect(() => {
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token) {
      router.replace("/login");
      return;
    }

    async function loadClient() {
      try {
        setLoading(true);
        setError(null);

        const meResponse = await fetch(`${apiBaseUrl}/auth/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!meResponse.ok) {
          throw new Error("Session expired");
        }

        const me: { username: string; role: string } = await meResponse.json();
        setRole(me.role);

        const response = await fetch(`${apiBaseUrl}/clients/${clientId}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          throw new Error("Unable to load client detail");
        }

        const clientData: ClientDetail = await response.json();
        setClient(clientData);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Unable to load client detail");
      } finally {
        setLoading(false);
      }
    }

    void loadClient();
  }, [clientId, router]);

  async function handleCompanySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token || role !== "admin") {
      return;
    }

    try {
      setCreatingCompany(true);
      setError(null);

      const response = await fetch(`${apiBaseUrl}/clients/${clientId}/companies`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: newCompany.name.trim(),
          status: newCompany.status,
          industry: newCompany.industry.trim() || null,
          contact_email: newCompany.contact_email.trim() || null,
          contact_phone: newCompany.contact_phone.trim() || null,
          address: newCompany.address.trim() || null,
          cra_business_number: newCompany.cra_business_number.trim() || null,
          revqc_neq_number: newCompany.revqc_neq_number.trim() || null,
        }),
      });

      if (!response.ok) {
        const payload: { detail?: string } = await response.json().catch(() => ({}));
        throw new Error(payload.detail ?? "Unable to create company");
      }

      const updatedClient: ClientDetail = await response.json();
      setClient(updatedClient);
      setNewCompany({
        name: "",
        status: "Currently Active",
        industry: "",
        contact_email: "",
        contact_phone: "",
        address: "",
        cra_business_number: "",
        revqc_neq_number: "",
      });
      setShowCompanyForm(false);
    } catch (companyError) {
      setError(companyError instanceof Error ? companyError.message : "Unable to create company");
    } finally {
      setCreatingCompany(false);
    }
  }

  return (
    <main className="page-shell">
      <div className="frame">
        <section className="panel hero-main">
          <div className="eyebrow">Client detail</div>
          <h1 style={{ fontSize: "clamp(2.1rem, 4vw, 3.3rem)" }}>
            {loading ? "Loading client..." : client?.name ?? "Client not found"}
          </h1>
          {client?.contact_phone ? <p className="lede" style={{ marginTop: -8 }}>Phone: {client.contact_phone}</p> : null}
          <p className="lede">
            This page combines the client profile and the linked companies.
          </p>
          <div className="actions">
            <Link className="button-secondary" href="/dashboard">
              Back to dashboard
            </Link>
            {role === "admin" ? (
              <button className="button-secondary" type="button" onClick={() => setShowCompanyForm((current) => !current)}>
                Add a company under this client
              </button>
            ) : null}
          </div>
        </section>

        {error ? <p className="hint" style={{ color: "#a33", marginTop: 20 }}>{error}</p> : null}

        {!loading && client ? (
          <div className="section-grid" style={{ marginTop: 24 }}>
            {role === "admin" && showCompanyForm ? (
              <article className="panel card" style={{ gridColumn: "1 / -1" }}>
                <h3>Add a company under this client</h3>
                <form onSubmit={handleCompanySubmit} style={{ display: "grid", gap: 12 }}>
                  <div className="section-grid" style={{ marginTop: 0 }}>
                    <label className="field" style={{ marginBottom: 0 }}>
                      <span>Company name</span>
                      <input
                        required
                        value={newCompany.name}
                        onChange={(event) => setNewCompany((current) => ({ ...current, name: event.target.value }))}
                        placeholder="ABC Manufacturing Ltd."
                      />
                    </label>
                    <label className="field" style={{ marginBottom: 0 }}>
                      <span>Status</span>
                      <input
                        value={newCompany.status}
                        onChange={(event) => setNewCompany((current) => ({ ...current, status: event.target.value }))}
                      />
                    </label>
                    <label className="field" style={{ marginBottom: 0 }}>
                      <span>Industry</span>
                      <input
                        value={newCompany.industry}
                        onChange={(event) => setNewCompany((current) => ({ ...current, industry: event.target.value }))}
                      />
                    </label>
                    <label className="field" style={{ marginBottom: 0 }}>
                      <span>Contact email</span>
                      <input
                        value={newCompany.contact_email}
                        onChange={(event) => setNewCompany((current) => ({ ...current, contact_email: event.target.value }))}
                      />
                    </label>
                    <label className="field" style={{ marginBottom: 0 }}>
                      <span>Contact phone</span>
                      <input
                        value={newCompany.contact_phone}
                        onChange={(event) => setNewCompany((current) => ({ ...current, contact_phone: event.target.value }))}
                      />
                    </label>
                    <label className="field" style={{ marginBottom: 0 }}>
                      <span>Address</span>
                      <input
                        value={newCompany.address}
                        onChange={(event) => setNewCompany((current) => ({ ...current, address: event.target.value }))}
                      />
                    </label>
                    <label className="field" style={{ marginBottom: 0 }}>
                      <span>CRA business number</span>
                      <input
                        value={newCompany.cra_business_number}
                        onChange={(event) =>
                          setNewCompany((current) => ({ ...current, cra_business_number: event.target.value }))
                        }
                      />
                    </label>
                    <label className="field" style={{ marginBottom: 0 }}>
                      <span>RevQc NEQ number</span>
                      <input
                        value={newCompany.revqc_neq_number}
                        onChange={(event) =>
                          setNewCompany((current) => ({ ...current, revqc_neq_number: event.target.value }))
                        }
                      />
                    </label>
                  </div>
                  <button className="button" type="submit" disabled={creatingCompany}>
                    {creatingCompany ? "Creating..." : "Create company"}
                  </button>
                </form>
              </article>
            ) : null}

            <article className="panel card" style={{ gridColumn: "1 / -1" }}>
              <h3>Client profile</h3>
              <p>Client name: {client.name}</p>
              <p>Phone: {client.contact_phone ?? "Not set"}</p>
              <p>Status: {client.status}</p>
              <p>Industry: {client.industry ?? "Not set"}</p>
              <p>Contact email: {client.contact_email ?? "Not set"}</p>
              <p>Contact phone: {client.contact_phone ?? "Not set"}</p>
              <p style={{ marginBottom: 0 }}>Address: {client.address ?? "Not set"}</p>
            </article>

            <article className="panel card" style={{ gridColumn: "1 / -1" }}>
              <h3>Companies and filing requirements</h3>
              {sortedCompanies.length === 0 ? <p>No companies linked yet.</p> : null}
              {sortedCompanies.map((company) => (
                <div key={company.id} style={{ marginBottom: 24 }}>
                  <h4 style={{ marginBottom: 8 }}>{company.name}</h4>
                  <p>Status: {company.status}</p>
                  <p>Industry: {company.industry ?? "Not set"}</p>
                  <p>CRA business number: {company.cra_business_number ?? "Not set"}</p>
                  <p>RevQc NEQ number: {company.revqc_neq_number ?? "Not set"}</p>
                  <p>RevQc identification number: {company.revqc_identification_number ?? "Not set"}</p>
                  <div className="panel" style={{ padding: 16, boxShadow: "none" }}>
                    <strong>Report obligations</strong>
                    {company.report_requirements.length === 0 ? <p style={{ marginBottom: 0 }}>No reporting items assigned.</p> : null}
                    {company.report_requirements.map((report) => (
                      <div key={report.id} style={{ marginTop: 10 }}>
                        <p style={{ marginBottom: 4 }}>
                          {report.report_name} · {report.authority} · {report.frequency}
                        </p>
                        <p style={{ marginBottom: 0 }}>
                          {report.is_mandatory ? "Mandatory" : "Optional"} {report.is_active ? "· Active" : "· Inactive"}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </article>

          </div>
        ) : null}
      </div>
    </main>
  );
}