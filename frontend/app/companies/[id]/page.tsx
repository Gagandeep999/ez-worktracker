"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { FormEvent, useEffect, useState, type ReactNode } from "react";
import { formatDate, formatPhoneNumber } from "../../lib/formatters";

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

type ClientSummary = {
  id: number;
  name: string;
  contact_phone: string | null;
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
  cra_corporation_key: string | null;
  cra_authorization: string | null;
  cra_manage_corporation: string | null;
  revqc_neq_number: string | null;
  revqc_identification_number: string | null;
  revqc_clicsequr_express_code: string | null;
  revqc_clicsequr_business_user_code: string | null;
  revqc_clicsequr_business_password: string | null;
  revqc_clicsequr_authenticator_code: string | null;
  revqc_authorization: string | null;
  client: ClientSummary | null;
  report_requirements: ReportRequirement[];
  notes: CompanyNote[];
};

type ReportCatalogItem = {
  report_name: string;
  authority: string;
  frequency: string;
  is_mandatory: boolean;
};

type CompanyForm = {
  client_id: string;
  name: string;
  corporation_number: string;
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
};

type ReportRequirement = {
  id: number;
  report_name: string;
  authority: string;
  frequency: string;
  is_mandatory: boolean;
  is_active: boolean;
  next_due_date: string | null;
  notes: string | null;
};

type ReportForm = {
  report_name: string;
  next_due_date: string;
  notes: string;
};

type CompanyNote = {
  id: number;
  client_id: number | null;
  company_id: number;
  created_by_user_id: number;
  body: string;
  created_at: string;
  created_by_username: string | null;
};

type NoteForm = {
  body: string;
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

export default function CompanyDetailPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const companyId = params.id;
  const [company, setCompany] = useState<Company | null>(null);
  const [clients, setClients] = useState<ClientSummary[]>([]);
  const [reportCatalog, setReportCatalog] = useState<ReportCatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savingReportIds, setSavingReportIds] = useState<number[]>([]);
  const [creatingReport, setCreatingReport] = useState(false);
  const [creatingNote, setCreatingNote] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [canManageReports, setCanManageReports] = useState(false);
  const [openSections, setOpenSections] = useState({
    profile: false,
    cra: false,
    revqc: false,
    obligations: true,
    notes: false,
  });
  const [form, setForm] = useState<CompanyForm>({
    client_id: "",
    name: "",
    corporation_number: "",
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
  const [newReport, setNewReport] = useState<ReportForm>({
    report_name: "",
    next_due_date: "",
    notes: "",
  });
  const [newNote, setNewNote] = useState<NoteForm>({ body: "" });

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

    async function loadCompany() {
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
        const isAdmin = me.role === "admin";
        const canManage = me.role === "admin" || me.role === "manager";
        setCanEdit(isAdmin);
        setCanManageReports(canManage);

        const requests: Promise<Response>[] = [
          fetch(`${apiBaseUrl}/companies/${companyId}`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${apiBaseUrl}/companies/report-catalog`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ];

        if (isAdmin) {
          requests.push(
            fetch(`${apiBaseUrl}/clients`, {
              headers: { Authorization: `Bearer ${token}` },
            }),
          );
        }

        const [companyResponse, catalogResponse, clientsResponse] = await Promise.all(requests);

        if (!companyResponse.ok) {
          throw new Error("Unable to load company detail");
        }

        if (!catalogResponse.ok) {
          throw new Error("Unable to load filing catalog");
        }

        const companyData: Company = await companyResponse.json();
        const catalogData: ReportCatalogItem[] = await catalogResponse.json();
        setCompany(companyData);
        setReportCatalog(catalogData);
        setClients(clientsResponse ? ((await clientsResponse.json()) as ClientSummary[]) : []);
        setForm({
          client_id: companyData.client?.id?.toString() ?? "",
          name: companyData.name,
          corporation_number: companyData.corporation_number ?? "",
          status: companyData.status,
          industry: companyData.industry ?? "",
          contact_email: companyData.contact_email ?? "",
          contact_phone: companyData.contact_phone ?? "",
          address: companyData.address ?? "",
          cra_business_number: companyData.cra_business_number ?? "",
          cra_corporation_key: companyData.cra_corporation_key ?? "",
          cra_authorization: companyData.cra_authorization ?? "",
          cra_manage_corporation: companyData.cra_manage_corporation ?? "",
          revqc_neq_number: companyData.revqc_neq_number ?? "",
          revqc_identification_number: companyData.revqc_identification_number ?? "",
          revqc_clicsequr_express_code: companyData.revqc_clicsequr_express_code ?? "",
          revqc_clicsequr_business_user_code: companyData.revqc_clicsequr_business_user_code ?? "",
          revqc_clicsequr_business_password: companyData.revqc_clicsequr_business_password ?? "",
          revqc_clicsequr_authenticator_code: companyData.revqc_clicsequr_authenticator_code ?? "",
          revqc_authorization: companyData.revqc_authorization ?? "",
        });
        setNewReport({
          report_name: "",
          next_due_date: "",
          notes: "",
        });
        setNewNote({ body: "" });
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Unable to load company detail");
      } finally {
        setLoading(false);
      }
    }

    void loadCompany();
  }, [companyId, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit) {
      return;
    }
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token) {
      return;
    }

    try {
      setSaving(true);
      setError(null);

      const response = await fetch(`${apiBaseUrl}/companies/${companyId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          client_id: Number(form.client_id),
          name: form.name.trim(),
          corporation_number: form.corporation_number.trim() || null,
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
        throw new Error(payload.detail ?? "Unable to save company");
      }

      const updatedCompany: Company = await response.json();
      setCompany(updatedCompany);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save company");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteCompany() {
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token || !canEdit) {
      return;
    }

    if (!window.confirm("Delete this company and its related reports and notes?")) {
      return;
    }

    try {
      setDeleting(true);
      setError(null);

      const response = await fetch(`${apiBaseUrl}/companies/${companyId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        const payload: { detail?: string } = await response.json().catch(() => ({}));
        throw new Error(payload.detail ?? "Unable to delete company");
      }

      router.push("/companies/manage");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Unable to delete company");
    } finally {
      setDeleting(false);
    }
  }

  async function handleReportCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManageReports) {
      return;
    }
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token) {
      return;
    }

    try {
      setCreatingReport(true);
      setError(null);

      const response = await fetch(`${apiBaseUrl}/companies/${companyId}/reports`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          report_name: newReport.report_name.trim(),
          next_due_date: newReport.next_due_date || null,
          notes: newReport.notes.trim() || null,
        }),
      });

      if (!response.ok) {
        const payload: { detail?: string } = await response.json().catch(() => ({}));
        throw new Error(payload.detail ?? "Unable to create report obligation");
      }

      const createdReport: ReportRequirement = await response.json();
      setCompany((current) =>
        current
          ? {
              ...current,
              report_requirements: current.report_requirements.some((item) => item.id === createdReport.id)
                ? current.report_requirements.map((item) => (item.id === createdReport.id ? createdReport : item))
                : [...current.report_requirements, createdReport],
            }
          : current,
      );
      setNewReport({
        report_name: "",
        next_due_date: "",
        notes: "",
      });
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Unable to create report obligation");
    } finally {
      setCreatingReport(false);
    }
  }

  async function handleReportUpdate(reportId: number, report: ReportRequirement) {
    if (!canManageReports) {
      return;
    }
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token) {
      return;
    }

    try {
      setSavingReportIds((current) => [...current, reportId]);
      setError(null);

      const response = await fetch(`${apiBaseUrl}/companies/${companyId}/reports/${reportId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          report_name: report.report_name,
          next_due_date: report.next_due_date,
          notes: report.notes,
        }),
      });

      if (!response.ok) {
        const payload: { detail?: string } = await response.json().catch(() => ({}));
        throw new Error(payload.detail ?? "Unable to update report obligation");
      }

      const updatedReport: ReportRequirement = await response.json();
      setCompany((current) =>
        current
          ? {
              ...current,
              report_requirements: current.report_requirements.map((item) =>
                item.id === reportId ? updatedReport : item,
              ),
            }
          : current,
      );
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Unable to update report obligation");
    } finally {
      setSavingReportIds((current) => current.filter((id) => id !== reportId));
    }
  }

  async function handleNoteCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit) {
      return;
    }
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token || !newNote.body.trim()) {
      return;
    }

    try {
      setCreatingNote(true);
      setError(null);

      const response = await fetch(`${apiBaseUrl}/companies/${companyId}/notes`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ body: newNote.body.trim() }),
      });

      if (!response.ok) {
        const payload: { detail?: string } = await response.json().catch(() => ({}));
        throw new Error(payload.detail ?? "Unable to create note");
      }

      const createdNote: CompanyNote = await response.json();
      setCompany((current) =>
        current
          ? {
              ...current,
              notes: [createdNote, ...current.notes],
            }
          : current,
      );
      setNewNote({ body: "" });
    } catch (noteError) {
      setError(noteError instanceof Error ? noteError.message : "Unable to create note");
    } finally {
      setCreatingNote(false);
    }
  }

  return (
    <main className="page-shell">
      <div className="frame">
        <section className="panel hero-main">
          <div className="eyebrow">Company detail</div>
          <h1 style={{ fontSize: "clamp(2.1rem, 4vw, 3.3rem)" }}>
            {loading ? "Loading company..." : company?.name ?? "Company not found"}
          </h1>
          {!loading && company ? (
            <div className="company-mobile-summary">
              <div>
                <span>Status</span>
                <strong>{company.status}</strong>
              </div>
              <div>
                <span>Client</span>
                <strong>{company.client?.name ?? "Not set"}</strong>
              </div>
              <div>
                <span>Phone</span>
                <strong>{formatPhoneNumber(company.client?.contact_phone)}</strong>
              </div>
            </div>
          ) : null}
          {company?.client ? (
            <p className="lede" style={{ marginTop: -8 }}>
              Under client: {company.client.name}
              {company.client.contact_phone ? ` · ${formatPhoneNumber(company.client.contact_phone)}` : ""}
            </p>
          ) : null}
          <p className="lede">
            Use this page to manage the company’s CRA and Revenu Québec data directly.
          </p>
          <div className="actions">
            <Link className="button-secondary" href="/dashboard">
              Back to dashboard
            </Link>
            {company?.client ? (
              <Link className="button-secondary" href={`/clients/${company.client.id}`}>
                View client file
              </Link>
            ) : null}
          </div>
        </section>

        {error ? <p className="hint" style={{ color: "#a33", marginTop: 20 }}>{error}</p> : null}

        {!loading && company ? (
          canEdit ? (
            <>
              <div className="company-sticky-actions">
                <button className="button" type="submit" form="company-detail-form" disabled={saving}>
                  {saving ? "Saving..." : "Save company"}
                </button>
                <button className="button-secondary" type="button" onClick={() => void handleDeleteCompany()} disabled={deleting}>
                  {deleting ? "Deleting..." : "Delete company"}
                </button>
              </div>

              <form id="company-detail-form" onSubmit={handleSubmit} className="section-grid" style={{ marginTop: 24 }}>
                <article className="accordion-card panel card" style={{ gridColumn: "1 / -1" }}>
                  <CollapsibleSection
                    title="Company profile"
                    open={openSections.profile}
                    onToggle={() => toggleSection("profile")}
                    description="Basic company identity and contact info"
                  >
                  <div className="section-grid accordion-inner-grid">
                    <label className="field" style={{ marginBottom: 0 }}>
                      <span>Client</span>
                      <select
                        value={form.client_id}
                        onChange={(event) => setForm((current) => ({ ...current, client_id: event.target.value }))}
                      >
                        <option value="">Select a client</option>
                        {clients.map((client) => (
                          <option key={client.id} value={client.id}>
                            {client.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field" style={{ marginBottom: 0 }}>
                      <span>Company name</span>
                      <input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} />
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
                  </div>
                  </CollapsibleSection>
                </article>

                <article className="accordion-card panel card" style={{ gridColumn: "1 / -1" }}>
                  <CollapsibleSection
                    title="CRA data"
                    open={openSections.cra}
                    onToggle={() => toggleSection("cra")}
                    description="Business and authorization credentials"
                  >
                  <div className="section-grid accordion-inner-grid">
                    <label className="field" style={{ marginBottom: 0 }}>
                      <span>CRA business number</span>
                      <input value={form.cra_business_number} onChange={(event) => setForm((current) => ({ ...current, cra_business_number: event.target.value }))} />
                    </label>
                    <label className="field" style={{ marginBottom: 0 }}>
                      <span>CRA corporation number</span>
                      <input value={form.corporation_number} onChange={(event) => setForm((current) => ({ ...current, corporation_number: event.target.value }))} />
                    </label>
                    <label className="field" style={{ marginBottom: 0 }}>
                      <span>CRA corporation key</span>
                      <input value={form.cra_corporation_key} onChange={(event) => setForm((current) => ({ ...current, cra_corporation_key: event.target.value }))} />
                    </label>
                    <label className="field" style={{ marginBottom: 0 }}>
                      <span>CRA authorization</span>
                      <input value={form.cra_authorization} onChange={(event) => setForm((current) => ({ ...current, cra_authorization: event.target.value }))} />
                    </label>
                    <label className="field" style={{ marginBottom: 0 }}>
                      <span>CRA manage corporation</span>
                      <input value={form.cra_manage_corporation} onChange={(event) => setForm((current) => ({ ...current, cra_manage_corporation: event.target.value }))} />
                    </label>
                  </div>
                  </CollapsibleSection>
                </article>

                <article className="accordion-card panel card" style={{ gridColumn: "1 / -1" }}>
                  <CollapsibleSection
                    title="Revenu Québec data"
                    open={openSections.revqc}
                    onToggle={() => toggleSection("revqc")}
                    description="Identification and authorization credentials"
                  >
                  <div className="section-grid accordion-inner-grid">
                    <label className="field" style={{ marginBottom: 0 }}>
                      <span>RevQc NEQ number</span>
                      <input value={form.revqc_neq_number} onChange={(event) => setForm((current) => ({ ...current, revqc_neq_number: event.target.value }))} />
                    </label>
                    <label className="field" style={{ marginBottom: 0 }}>
                      <span>RevQc identification number</span>
                      <input value={form.revqc_identification_number} onChange={(event) => setForm((current) => ({ ...current, revqc_identification_number: event.target.value }))} />
                    </label>
                    <label className="field" style={{ marginBottom: 0 }}>
                      <span>RevQc ClicSequr express code</span>
                      <input value={form.revqc_clicsequr_express_code} onChange={(event) => setForm((current) => ({ ...current, revqc_clicsequr_express_code: event.target.value }))} />
                    </label>
                    <label className="field" style={{ marginBottom: 0 }}>
                      <span>RevQc business user code</span>
                      <input value={form.revqc_clicsequr_business_user_code} onChange={(event) => setForm((current) => ({ ...current, revqc_clicsequr_business_user_code: event.target.value }))} />
                    </label>
                    <label className="field" style={{ marginBottom: 0 }}>
                      <span>RevQc business password</span>
                      <input value={form.revqc_clicsequr_business_password} onChange={(event) => setForm((current) => ({ ...current, revqc_clicsequr_business_password: event.target.value }))} />
                    </label>
                    <label className="field" style={{ marginBottom: 0 }}>
                      <span>RevQc authenticator code</span>
                      <input value={form.revqc_clicsequr_authenticator_code} onChange={(event) => setForm((current) => ({ ...current, revqc_clicsequr_authenticator_code: event.target.value }))} />
                    </label>
                    <label className="field" style={{ marginBottom: 0 }}>
                      <span>RevQc authorization</span>
                      <input value={form.revqc_authorization} onChange={(event) => setForm((current) => ({ ...current, revqc_authorization: event.target.value }))} />
                    </label>
                  </div>
                  </CollapsibleSection>
                </article>

              </form>

              {canManageReports ? (
                <article className="accordion-card panel card" style={{ gridColumn: "1 / -1", marginTop: 24 }}>
                  <CollapsibleSection
                    title="Filing obligations"
                    open={openSections.obligations}
                    onToggle={() => toggleSection("obligations")}
                    description="Manage report due dates and notes"
                  >
                    <p className="lede" style={{ marginBottom: 16 }}>
                      Choose a report from the catalog, set the next due date, and save notes for the next filing cycle.
                    </p>

                    <form onSubmit={handleReportCreate} className="panel accordion-subpanel" >
                      <div className="obligation-form-grid">
                        <label className="field" style={{ marginBottom: 0 }}>
                          <span>Report title</span>
                          <select value={newReport.report_name} onChange={(event) => setNewReport((current) => ({ ...current, report_name: event.target.value }))}>
                            <option value="">Select a report</option>
                            {reportCatalog.map((report) => (
                              <option key={report.report_name} value={report.report_name}>
                                {report.report_name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="field" style={{ marginBottom: 0 }}>
                          <span>Next due date</span>
                          <input
                            type="date"
                            value={newReport.next_due_date}
                            onChange={(event) => setNewReport((current) => ({ ...current, next_due_date: event.target.value }))}
                          />
                        </label>
                        <label className="field obligation-notes-input" style={{ marginBottom: 0 }}>
                          <span>Notes</span>
                          <textarea
                            rows={1}
                            value={newReport.notes}
                            onChange={(event) => setNewReport((current) => ({ ...current, notes: event.target.value }))}
                            placeholder="Add filing instructions, reminders, or context..."
                            style={{ resize: "vertical", minHeight: 48 }}
                          />
                        </label>
                        <button className="button obligation-inline-save" type="submit" disabled={creatingReport || !newReport.report_name}>
                          {creatingReport ? "Saving..." : "Save obligation"}
                        </button>
                      </div>
                    </form>

                    <div className="obligations-grid" style={{ marginTop: 20 }}>
                      {company.report_requirements.length === 0 ? <p>No filing obligations have been added yet.</p> : null}
                      <div className="obligations-list">
                        {company.report_requirements.map((report) => (
                          <article key={report.id} className="obligation-card">
                            <div className="obligation-card-summary">
                              <span>{report.report_name}</span>
                              <span>{report.authority}</span>
                              <span>{report.frequency}</span>
                            </div>
                            <div className="obligation-card-details">
                              <label className="field obligation-inline-field" style={{ marginBottom: 0 }}>
                                <span>Due date</span>
                                <input
                                  type="date"
                                  value={report.next_due_date ?? ""}
                                  onChange={(event) =>
                                    setCompany((current) =>
                                      current
                                        ? {
                                            ...current,
                                            report_requirements: current.report_requirements.map((item) =>
                                              item.id === report.id ? { ...item, next_due_date: event.target.value || null } : item,
                                            ),
                                          }
                                        : current,
                                    )
                                  }
                                />
                              </label>
                              <label className="field obligation-inline-field obligation-notes-inline" style={{ marginBottom: 0 }}>
                                <span>Notes</span>
                                <textarea
                                  rows={1}
                                  value={report.notes ?? ""}
                                  onChange={(event) =>
                                    setCompany((current) =>
                                      current
                                        ? {
                                            ...current,
                                            report_requirements: current.report_requirements.map((item) =>
                                              item.id === report.id ? { ...item, notes: event.target.value } : item,
                                            ),
                                          }
                                        : current,
                                    )
                                  }
                                  style={{ resize: "vertical", minHeight: 48 }}
                                />
                              </label>
                              <button className="button-secondary obligation-inline-save" type="button" disabled={savingReportIds.includes(report.id)} onClick={() => void handleReportUpdate(report.id, report)}>
                                {savingReportIds.includes(report.id) ? "Saving..." : "Update"}
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                    </div>
                  </CollapsibleSection>
                </article>
              ) : null}

              <article className="accordion-card panel card" style={{ gridColumn: "1 / -1", marginTop: 24 }}>
                <CollapsibleSection
                  title="Notes and work items"
                  open={openSections.notes}
                  onToggle={() => toggleSection("notes")}
                  description="Capture follow-ups and internal tasks"
                >
                  <p className="lede" style={{ marginBottom: 16 }}>
                    Keep the conversation history and follow-up tasks here for this company.
                  </p>

                  {company.notes.length === 0 ? <p>No notes yet.</p> : null}
                  {company.notes.map((note) => (
                    <div key={note.id} style={{ paddingBottom: 16, marginBottom: 16, borderBottom: "1px solid var(--border)" }}>
                      <p style={{ marginBottom: 6 }}>{note.body}</p>
                      <p style={{ marginBottom: 0, color: "var(--muted)" }}>
                        {note.created_by_username ?? "Unknown user"} · {formatDate(note.created_at)}
                      </p>
                    </div>
                  ))}

                  <form onSubmit={handleNoteCreate} style={{ display: "grid", gap: 12 }}>
                    <label className="field" style={{ marginBottom: 0 }}>
                      <span>Add note or work item</span>
                      <textarea
                        rows={4}
                        value={newNote.body}
                        onChange={(event) => setNewNote({ body: event.target.value })}
                        placeholder="Capture a conversation, follow-up, or internal work item for this company..."
                        style={{ resize: "vertical" }}
                      />
                    </label>
                    <button className="button" type="submit" disabled={creatingNote}>
                      {creatingNote ? "Saving..." : "Save note"}
                    </button>
                  </form>
                </CollapsibleSection>
              </article>
            </>
          ) : (
            <div className="company-readonly-stack">
              <article className="accordion-card panel card company-readonly-card" style={{ gridColumn: "1 / -1" }}>
                <CollapsibleSection
                  title="Company profile"
                  open={openSections.profile}
                  onToggle={() => toggleSection("profile")}
                  description="Basic company identity and contact info"
                >
                  <div className="company-readonly-list">
                    <p>Status: {company.status}</p>
                    <p>Industry: {company.industry ?? "Not set"}</p>
                    <p>Contact email: {company.contact_email ?? "Not set"}</p>
                    <p>Contact phone: {formatPhoneNumber(company.contact_phone)}</p>
                    <p>Address: {company.address ?? "Not set"}</p>
                  </div>
                </CollapsibleSection>
              </article>

              <article className="accordion-card panel card company-readonly-card" style={{ gridColumn: "1 / -1" }}>
                <CollapsibleSection
                  title="CRA data"
                  open={openSections.cra}
                  onToggle={() => toggleSection("cra")}
                  description="Business and authorization credentials"
                >
                  <div className="company-readonly-list">
                    <p>Business number: {company.cra_business_number ?? "Not set"}</p>
                    <p>CRA corporation number: {company.corporation_number ?? "Not set"}</p>
                    <p>Corporation key: {company.cra_corporation_key ?? "Not set"}</p>
                    <p>Authorization: {company.cra_authorization ?? "Not set"}</p>
                    <p>Manage corporation: {company.cra_manage_corporation ?? "Not set"}</p>
                  </div>
                </CollapsibleSection>
              </article>

              <article className="accordion-card panel card company-readonly-card" style={{ gridColumn: "1 / -1" }}>
                <CollapsibleSection
                  title="Revenu Québec data"
                  open={openSections.revqc}
                  onToggle={() => toggleSection("revqc")}
                  description="Identification and authorization credentials"
                >
                  <div className="company-readonly-list">
                    <p>NEQ number: {company.revqc_neq_number ?? "Not set"}</p>
                    <p>Identification number: {company.revqc_identification_number ?? "Not set"}</p>
                    <p>Express code: {company.revqc_clicsequr_express_code ?? "Not set"}</p>
                    <p>User code: {company.revqc_clicsequr_business_user_code ?? "Not set"}</p>
                    <p>Business password: {company.revqc_clicsequr_business_password ?? "Not set"}</p>
                    <p>Authenticator code: {company.revqc_clicsequr_authenticator_code ?? "Not set"}</p>
                    <p>Authorization: {company.revqc_authorization ?? "Not set"}</p>
                  </div>
                </CollapsibleSection>
              </article>

              <article className="accordion-card panel card company-readonly-card" style={{ gridColumn: "1 / -1" }}>
                <CollapsibleSection
                  title="Filing obligations"
                  open={openSections.obligations}
                  onToggle={() => toggleSection("obligations")}
                  description="Report schedule and notes"
                >
                  <div className="obligations-grid">
                    {company.report_requirements.length === 0 ? <p>No filing obligations have been added yet.</p> : null}
                    <div className="obligations-list obligations-list-readonly">
                      {company.report_requirements.map((report) => (
                        <article key={report.id} className="obligation-card obligation-card-readonly">
                        <p style={{ marginBottom: 4 }}>{report.report_name}</p>
                        <p style={{ marginBottom: 4 }}>
                          {report.authority} · {report.frequency} · {report.is_mandatory ? "Mandatory" : "Optional"} · {report.is_active ? "Active" : "Inactive"}
                        </p>
                        <p style={{ marginBottom: 4 }}>Next due date: {formatDate(report.next_due_date)}</p>
                        <p style={{ marginBottom: 0 }}>Notes: {report.notes ?? "None"}</p>
                        </article>
                      ))}
                    </div>
                  </div>
                </CollapsibleSection>
              </article>

              <article className="accordion-card panel card company-readonly-card" style={{ gridColumn: "1 / -1" }}>
                <CollapsibleSection
                  title="Notes and work items"
                  open={openSections.notes}
                  onToggle={() => toggleSection("notes")}
                  description="Conversation history and work items"
                >
                  <div className="company-readonly-list">
                    {company.notes.length === 0 ? <p>No notes yet.</p> : null}
                    {company.notes.map((note) => (
                      <div key={note.id} className="company-note-item">
                        <p style={{ marginBottom: 6 }}>{note.body}</p>
                        <p style={{ marginBottom: 0, color: "var(--muted)" }}>
                          {note.created_by_username ?? "Unknown user"} · {formatDate(note.created_at)}
                        </p>
                      </div>
                    ))}
                  </div>
                </CollapsibleSection>
              </article>
            </div>
          )
        ) : null}
      </div>
    </main>
  );
}