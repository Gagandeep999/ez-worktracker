"use client";

import Link from "next/link";
import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import { formatPhoneNumber } from "../../lib/formatters";

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

type Client = {
  id: number;
  name: string;
  contact_phone: string | null;
};

type Company = {
  id: number;
  name: string;
  status: string;
  industry: string | null;
  client: Client | null;
};

type CompanyForm = {
  client_id: string;
  name: string;
  corporation_number: string;
  ontario_registration_number: string;
  ontario_registration_status: string;
  status: string;
  industry: string;
  contact_email: string;
  contact_phone: string;
  address: string;
  cra_business_number: string;
  cra_corporation_key: string;
  cra_authorization: string;
  cra_manage_corporation: string;
  revqc_neq_number: string;
  revqc_identification_number: string;
  revqc_clicsequr_express_code: string;
  revqc_clicsequr_business_user_code: string;
  revqc_clicsequr_business_password: string;
  revqc_clicsequr_authenticator_code: string;
  revqc_authorization: string;
  registrations: Array<{
    authority_name: string;
    registry_type: string;
    jurisdiction: string;
    registration_number: string;
    status: string;
  }>;
};

export default function ManageCompaniesPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<CompanyForm>({
    client_id: "",
    name: "",
    corporation_number: "",
    ontario_registration_number: "",
    ontario_registration_status: "",
    status: "Currently Active",
    industry: "",
    contact_email: "",
    contact_phone: "",
    address: "",
    cra_business_number: "",
    cra_corporation_key: "",
    cra_authorization: "",
    cra_manage_corporation: "",
    revqc_neq_number: "",
    revqc_identification_number: "",
    revqc_clicsequr_express_code: "",
    revqc_clicsequr_business_user_code: "",
    revqc_clicsequr_business_password: "",
    revqc_clicsequr_authenticator_code: "",
    revqc_authorization: "",
    registrations: [],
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

        const [clientsResponse, companiesResponse] = await Promise.all([
          fetch(`${apiBaseUrl}/clients`, { headers: { Authorization: `Bearer ${token}` } }),
          fetch(`${apiBaseUrl}/companies`, { headers: { Authorization: `Bearer ${token}` } }),
        ]);

        if (!clientsResponse.ok) {
          throw new Error("Unable to load clients");
        }

        if (!companiesResponse.ok) {
          throw new Error("Unable to load companies");
        }

        setClients((await clientsResponse.json()) as Client[]);
        setCompanies((await companiesResponse.json()) as Company[]);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Unable to load companies");
      } finally {
        setLoading(false);
      }
    }

    void loadData();
  }, []);

  async function handleCreateCompany(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token || !form.client_id) {
      return;
    }

    try {
      setSaving(true);
      setError(null);

      const response = await fetch(`${apiBaseUrl}/companies`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          client_id: Number(form.client_id),
          name: form.name.trim(),
          corporation_number: form.corporation_number.trim() || null,
          ontario_registration_number: form.ontario_registration_number.trim() || null,
          ontario_registration_status: form.ontario_registration_status.trim() || null,
          registrations: form.registrations
            .filter((registration) => registration.authority_name.trim())
            .map((registration) => ({
              ...registration,
              authority_name: registration.authority_name.trim(),
              jurisdiction: registration.jurisdiction.trim() || null,
              registration_number: registration.registration_number.trim() || null,
              status: registration.status.trim() || null,
            })),
          status: form.status,
          industry: form.industry.trim() || null,
          contact_email: form.contact_email.trim() || null,
          contact_phone: form.contact_phone.trim() || null,
          address: form.address.trim() || null,
          cra_business_number: form.cra_business_number.trim() || null,
          cra_corporation_key: form.cra_corporation_key.trim() || null,
          cra_authorization: form.cra_authorization.trim() || null,
          cra_manage_corporation: form.cra_manage_corporation.trim() || null,
          revqc_neq_number: form.revqc_neq_number.trim() || null,
          revqc_identification_number: form.revqc_identification_number.trim() || null,
          revqc_clicsequr_express_code: form.revqc_clicsequr_express_code.trim() || null,
          revqc_clicsequr_business_user_code: form.revqc_clicsequr_business_user_code.trim() || null,
          revqc_clicsequr_business_password: form.revqc_clicsequr_business_password.trim() || null,
          revqc_clicsequr_authenticator_code: form.revqc_clicsequr_authenticator_code.trim() || null,
          revqc_authorization: form.revqc_authorization.trim() || null,
        }),
      });

      if (!response.ok) {
        const payload: { detail?: string } = await response.json().catch(() => ({}));
        throw new Error(payload.detail ?? "Unable to create company");
      }

      const createdCompany: Company = await response.json();
      setCompanies((current) => [createdCompany, ...current]);
      setForm({
        client_id: form.client_id,
        name: "",
        corporation_number: "",
        ontario_registration_number: "",
        ontario_registration_status: "",
        registrations: [],
        status: "Currently Active",
        industry: "",
        contact_email: "",
        contact_phone: "",
        address: "",
        cra_business_number: "",
        cra_corporation_key: "",
        cra_authorization: "",
        cra_manage_corporation: "",
        revqc_neq_number: "",
        revqc_identification_number: "",
        revqc_clicsequr_express_code: "",
        revqc_clicsequr_business_user_code: "",
        revqc_clicsequr_business_password: "",
        revqc_clicsequr_authenticator_code: "",
        revqc_authorization: "",
      });
      setCreateOpen(false);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Unable to create company");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="page-shell">
      <div className="frame">
        <section className="panel hero-main">
          <div className="eyebrow">Manage Companies</div>
          <h1 style={{ fontSize: "clamp(2.1rem, 4vw, 3.3rem)" }}>Create companies under an existing client.</h1>
          <p className="lede">
            The client selector is required so a company can never exist without an owning client.
          </p>
          <div className="actions">
            <Link className="button-secondary" href="/dashboard">
              Back to dashboard
            </Link>
            <Link className="button-secondary" href="/clients/manage">
              Manage Clients
            </Link>
            <Link className="button-secondary" href="/reports/manage">
              Manage Reports
            </Link>
            <button className="button" type="button" onClick={() => setCreateOpen(true)}>
              New Company
            </button>
          </div>
        </section>

        {error ? <p className="hint" style={{ color: "#a33", marginTop: 20 }}>{error}</p> : null}

        {createOpen && typeof document !== "undefined"
          ? createPortal(
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Create company"
                className="modal-overlay"
                onClick={() => setCreateOpen(false)}
                style={{ padding: 20 }}
              >
                <section
                  className="panel manage-entity-modal"
                  onClick={(event) => event.stopPropagation()}
                >
                  <div className="eyebrow">New company</div>
                  <h3 style={{ marginBottom: 12 }}>Create company</h3>
                  <form onSubmit={handleCreateCompany} style={{ display: "grid", gap: 12 }}>
                    <div className="section-grid" style={{ marginTop: 0 }}>
                      <label className="field" style={{ marginBottom: 0 }}>
                        <span>Client</span>
                        <select value={form.client_id} onChange={(event) => setForm((current) => ({ ...current, client_id: event.target.value }))}>
                          <option value="">Select a client</option>
                          {clients.map((client) => (
                            <option key={client.id} value={client.id}>
                              {client.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="field" style={{ marginBottom: 0 }}>
                        <span>Name</span>
                        <input required value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} />
                      </label>
                      <label className="field" style={{ marginBottom: 0 }}>
                        <span>Corporation number</span>
                        <input value={form.corporation_number} onChange={(event) => setForm((current) => ({ ...current, corporation_number: event.target.value }))} />
                      </label>
                      <label className="field" style={{ marginBottom: 0 }}>
                        <span>Ontario registry number</span>
                        <input value={form.ontario_registration_number} onChange={(event) => setForm((current) => ({ ...current, ontario_registration_number: event.target.value }))} />
                      </label>
                      <label className="field" style={{ marginBottom: 0 }}>
                        <span>Ontario registry status</span>
                        <input value={form.ontario_registration_status} onChange={(event) => setForm((current) => ({ ...current, ontario_registration_status: event.target.value }))} />
                      </label>
                      <label className="field" style={{ marginBottom: 0 }}>
                        <span>Status</span>
                        <input value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))} />
                      </label>
                      <label className="field" style={{ marginBottom: 0 }}>
                        <span>Industry</span>
                        <input value={form.industry} onChange={(event) => setForm((current) => ({ ...current, industry: event.target.value }))} />
                      </label>
                      <label className="field" style={{ marginBottom: 0 }}>
                        <span>Contact email</span>
                        <input value={form.contact_email} onChange={(event) => setForm((current) => ({ ...current, contact_email: event.target.value }))} />
                      </label>
                      <label className="field" style={{ marginBottom: 0 }}>
                        <span>Contact phone</span>
                        <input value={form.contact_phone} onChange={(event) => setForm((current) => ({ ...current, contact_phone: event.target.value }))} />
                      </label>
                      <label className="field" style={{ marginBottom: 0 }}>
                        <span>Address</span>
                        <input value={form.address} onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))} />
                      </label>
                      <label className="field" style={{ marginBottom: 0 }}>
                        <span>CRA business number</span>
                        <input value={form.cra_business_number} onChange={(event) => setForm((current) => ({ ...current, cra_business_number: event.target.value }))} />
                      </label>
                      <label className="field" style={{ marginBottom: 0 }}>
                        <span>RevQc NEQ number</span>
                        <input value={form.revqc_neq_number} onChange={(event) => setForm((current) => ({ ...current, revqc_neq_number: event.target.value }))} />
                      </label>
                      <div style={{ gridColumn: "1 / -1", display: "grid", gap: 12 }}>
                        <strong>Other provincial registrations</strong>
                        {form.registrations.map((registration, index) => (
                          <div key={index} className="section-grid" style={{ marginTop: 0 }}>
                            <input placeholder="Authority name" value={registration.authority_name} onChange={(event) => setForm((current) => ({ ...current, registrations: current.registrations.map((item, itemIndex) => itemIndex === index ? { ...item, authority_name: event.target.value } : item) }))} />
                            <input placeholder="Province or jurisdiction" value={registration.jurisdiction} onChange={(event) => setForm((current) => ({ ...current, registrations: current.registrations.map((item, itemIndex) => itemIndex === index ? { ...item, jurisdiction: event.target.value } : item) }))} />
                            <input placeholder="Registration number" value={registration.registration_number} onChange={(event) => setForm((current) => ({ ...current, registrations: current.registrations.map((item, itemIndex) => itemIndex === index ? { ...item, registration_number: event.target.value } : item) }))} />
                            <input placeholder="Status" value={registration.status} onChange={(event) => setForm((current) => ({ ...current, registrations: current.registrations.map((item, itemIndex) => itemIndex === index ? { ...item, status: event.target.value } : item) }))} />
                          </div>
                        ))}
                        <button className="button-secondary" type="button" onClick={() => setForm((current) => ({ ...current, registrations: [...current.registrations, { authority_name: "", registry_type: "provincial", jurisdiction: "", registration_number: "", status: "" }] }))}>
                          Add registration
                        </button>
                      </div>
                    </div>
                    <div className="actions manage-entity-modal-actions">
                      <button className="button-secondary" type="button" onClick={() => setCreateOpen(false)}>
                        Cancel
                      </button>
                      <button className="button" type="submit" disabled={saving}>
                        {saving ? "Creating..." : "Create company"}
                      </button>
                    </div>
                  </form>
                </section>
              </div>,
              document.body,
            )
          : null}

        <section className="panel" style={{ marginTop: 24, padding: 24 }}>
          <div className="eyebrow">Existing companies</div>
          {loading ? <p className="lede">Loading companies...</p> : null}
          {!loading && companies.length === 0 ? <p className="lede">No companies have been created yet.</p> : null}
          {companies.length > 0 ? (
            <>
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
                      <p>Status: {company.status}</p>
                      <p>Industry: {company.industry ?? "Industry not set"}</p>
                      <p>Client: {company.client?.name ?? "Unknown client"}</p>
                      <p>Client phone: {formatPhoneNumber(company.client?.contact_phone)}</p>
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