"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState, type ReactNode } from "react";
import { formatPhoneNumber } from "../../lib/formatters";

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

type ReportRecord = {
  id: number;
  report_name: string;
  period: string;
  due_date: string | null;
  status: string;
  notes: string | null;
  completed_at: string | null;
};

type Company = {
  id: number;
  name: string;
  corporation_number: string | null;
  status: string;
  industry: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  address: string | null;
  cra_business_number: string | null;
  revqc_neq_number: string | null;
  revqc_identification_number: string | null;
  report_records: ReportRecord[];
  report_requirements: ReportRequirement[];
};

type ClientDetail = {
  id: number;
  name: string;
  status: string;
  date_of_birth: string | null;
  sin: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  address: string | null;
  companies: Company[];
};

type ClientForm = {
  name: string;
  status: string;
  date_of_birth: string;
  sin: string;
  contact_email: string;
  contact_phone: string;
  address: string;
};

function CollapsibleSection({
  title,
  children,
  open,
  onToggle,
  description,
}: {
  title: string;
  children: ReactNode;
  open: boolean;
  onToggle: () => void;
  description?: string;
}) {
  return (
    <div className="accordion-card">
      <button className="accordion-trigger" type="button" onClick={onToggle} aria-expanded={open}>
        <span className="accordion-trigger-copy">
          <span className="accordion-title">{title}</span>
          {description ? <span className="accordion-description">{description}</span> : null}
        </span>
        <span className={`accordion-chevron${open ? " is-open" : ""}`}>⌄</span>
      </button>
      {open ? <div className="accordion-content">{children}</div> : null}
    </div>
  );
}

export default function ClientDetailPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const clientId = params.id;
  const [client, setClient] = useState<ClientDetail | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingClient, setSavingClient] = useState(false);
  const [deletingClient, setDeletingClient] = useState(false);
  const [openSections, setOpenSections] = useState({ profile: false, personalDetail: false });
  const [clientForm, setClientForm] = useState<ClientForm>({
    name: "",
    status: "Currently Active",
    date_of_birth: "",
    sin: "",
    contact_email: "",
    contact_phone: "",
    address: "",
  });

  const sortedCompanies = useMemo(() => client?.companies ?? [], [client]);

  function toggleSection(section: keyof typeof openSections) {
    setOpenSections((current) => ({
      ...current,
      [section]: !current[section],
    }));
  }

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
        setClientForm({
          name: clientData.name,
          status: clientData.status,
          date_of_birth: clientData.date_of_birth ?? "",
          sin: clientData.sin ?? "",
          contact_email: clientData.contact_email ?? "",
          contact_phone: clientData.contact_phone ?? "",
          address: clientData.address ?? "",
        });
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Unable to load client detail");
      } finally {
        setLoading(false);
      }
    }

    void loadClient();
  }, [clientId, router]);

  async function handleClientSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token || role !== "admin") {
      return;
    }

    try {
      setSavingClient(true);
      setError(null);

      const response = await fetch(`${apiBaseUrl}/clients/${clientId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: clientForm.name.trim(),
          status: clientForm.status,
          date_of_birth: clientForm.date_of_birth || null,
          sin: clientForm.sin.trim() || null,
          contact_email: clientForm.contact_email.trim() || null,
          contact_phone: clientForm.contact_phone.trim() || null,
          address: clientForm.address.trim() || null,
        }),
      });

      if (!response.ok) {
        const payload: { detail?: string } = await response.json().catch(() => ({}));
        throw new Error(payload.detail ?? "Unable to save client");
      }

      const updatedClient: ClientDetail = await response.json();
      setClient(updatedClient);
      setClientForm({
        name: updatedClient.name,
        status: updatedClient.status,
        date_of_birth: updatedClient.date_of_birth ?? "",
        sin: updatedClient.sin ?? "",
        contact_email: updatedClient.contact_email ?? "",
        contact_phone: updatedClient.contact_phone ?? "",
        address: updatedClient.address ?? "",
      });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save client");
    } finally {
      setSavingClient(false);
    }
  }

  async function handleClientDelete() {
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token || role !== "admin") {
      return;
    }

    if (!window.confirm("Delete this client and all of its linked companies?")) {
      return;
    }

    try {
      setDeletingClient(true);
      setError(null);

      const response = await fetch(`${apiBaseUrl}/clients/${clientId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        const payload: { detail?: string } = await response.json().catch(() => ({}));
        throw new Error(payload.detail ?? "Unable to delete client");
      }

      router.push("/clients/manage");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Unable to delete client");
    } finally {
      setDeletingClient(false);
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
          {client?.contact_phone ? <p className="lede" style={{ marginTop: -8 }}>Phone: {formatPhoneNumber(client.contact_phone)}</p> : null}
          <p className="lede">
            Use this page to edit or delete the client record. Companies are managed from the separate companies page.
          </p>
          <div className="actions">
            <Link className="button-secondary" href="/dashboard">
              Back to dashboard
            </Link>
            <Link className="button-secondary" href="/companies/manage">
              Manage companies
            </Link>
          </div>
        </section>

        {error ? <p className="hint" style={{ color: "#a33", marginTop: 20 }}>{error}</p> : null}

        {!loading && client ? (
          <div className="section-grid" style={{ marginTop: 24 }}>
            <form onSubmit={handleClientSubmit} className="panel card" style={{ gridColumn: "1 / -1", display: "grid", gap: 12 }}>
              <CollapsibleSection
                title="Client profile"
                open={openSections.profile}
                onToggle={() => toggleSection("profile")}
                description="Client identity and contact information"
              >
                <div className="section-grid accordion-inner-grid">
                  <label className="field" style={{ marginBottom: 0 }}>
                    <span>Client name</span>
                    <input required value={clientForm.name} onChange={(event) => setClientForm((current) => ({ ...current, name: event.target.value }))} />
                  </label>
                  <label className="field" style={{ marginBottom: 0 }}>
                    <span>Status</span>
                    <input value={clientForm.status} onChange={(event) => setClientForm((current) => ({ ...current, status: event.target.value }))} />
                  </label>
                  <label className="field" style={{ marginBottom: 0 }}>
                    <span>Contact email</span>
                    <input value={clientForm.contact_email} onChange={(event) => setClientForm((current) => ({ ...current, contact_email: event.target.value }))} />
                  </label>
                  <label className="field" style={{ marginBottom: 0 }}>
                    <span>Contact phone</span>
                    <input required value={clientForm.contact_phone} onChange={(event) => setClientForm((current) => ({ ...current, contact_phone: event.target.value }))} />
                  </label>
                  <label className="field" style={{ marginBottom: 0 }}>
                    <span>Address</span>
                    <input value={clientForm.address} onChange={(event) => setClientForm((current) => ({ ...current, address: event.target.value }))} />
                  </label>
                </div>
              </CollapsibleSection>

              <CollapsibleSection
                title="Personal detail"
                open={openSections.personalDetail}
                onToggle={() => toggleSection("personalDetail")}
                description="Date of birth and SIN"
              >
                <div className="section-grid accordion-inner-grid">
                  <label className="field" style={{ marginBottom: 0 }}>
                    <span>Date of birth</span>
                    <input type="date" value={clientForm.date_of_birth} onChange={(event) => setClientForm((current) => ({ ...current, date_of_birth: event.target.value }))} />
                  </label>
                  <label className="field" style={{ marginBottom: 0 }}>
                    <span>SIN</span>
                    <input
                      value={clientForm.sin}
                      onChange={(event) => setClientForm((current) => ({ ...current, sin: event.target.value }))}
                      placeholder="999-999-999"
                      inputMode="numeric"
                      maxLength={11}
                    />
                  </label>
                </div>
              </CollapsibleSection>
              <div className="actions client-actions-row" style={{ justifyContent: "space-between" }}>
                <button className="button" type="submit" disabled={savingClient}>
                  {savingClient ? "Saving..." : "Save client"}
                </button>
                <button className="button-secondary" type="button" onClick={handleClientDelete} disabled={deletingClient}>
                  {deletingClient ? "Deleting..." : "Delete client"}
                </button>
              </div>
            </form>

            <article className="panel card" style={{ gridColumn: "1 / -1" }}>
              <h3>Companies and filing requirements</h3>
              {sortedCompanies.length === 0 ? <p>No companies linked yet.</p> : null}
              {sortedCompanies.map((company) => (
                <div key={company.id} style={{ marginBottom: 24 }}>
                  <h4 style={{ marginBottom: 8 }}>
                    <Link className="table-company-link" href={`/companies/${company.id}`}>
                      {company.name}
                    </Link>
                  </h4>
                  <p>Corporation number: {company.corporation_number ?? "Not set"}</p>
                  <p>Status: {company.status}</p>
                  <p>Industry: {company.industry ?? "Not set"}</p>
                  <p>CRA business number: {company.cra_business_number ?? "Not set"}</p>
                  <p>RevQc NEQ number: {company.revqc_neq_number ?? "Not set"}</p>
                  <p>RevQc identification number: {company.revqc_identification_number ?? "Not set"}</p>
                  <div className="panel" style={{ padding: 16, boxShadow: "none" }}>
                    <strong>Filing records</strong>
                    {company.report_records.length === 0 ? <p style={{ marginBottom: 0 }}>No filing records added yet.</p> : null}
                    {company.report_records.map((record) => (
                      <div key={record.id} style={{ marginTop: 10 }}>
                        <p style={{ marginBottom: 4 }}>
                          {record.report_name} · {record.period}
                        </p>
                        <p style={{ marginBottom: 0 }}>
                          Due: {record.due_date ?? "Not set"} · Status: {record.status}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="panel" style={{ padding: 16, boxShadow: "none", marginTop: 10 }}>
                    <strong>Legacy report obligations</strong>
                    {company.report_requirements.length === 0 ? <p style={{ marginBottom: 0 }}>No legacy obligations assigned.</p> : null}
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