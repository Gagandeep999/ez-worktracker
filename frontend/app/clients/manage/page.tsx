"use client";

import Link from "next/link";
import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import { formatDate, formatPhoneNumber, formatSin } from "../../lib/formatters";

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

type Client = {
  id: number;
  name: string;
  status: string;
  date_of_birth: string | null;
  sin: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  address: string | null;
  companies: Array<{ id: number; name: string; status: string }>;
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

type GeneratedCredentials = {
  username: string;
  password: string;
  user_id: number;
  client_id: number;
};

export default function ManageClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [credentialClientId, setCredentialClientId] = useState<string>("");
  const [generatedCredentials, setGeneratedCredentials] = useState<GeneratedCredentials | null>(null);
  const [form, setForm] = useState<ClientForm>({
    name: "",
    status: "Currently Active",
    date_of_birth: "",
    sin: "",
    contact_email: "",
    contact_phone: "",
    address: "",
  });

  useEffect(() => {
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token) {
      window.location.replace("/login");
      return;
    }

    async function loadClients() {
      try {
        setLoading(true);
        setError(null);

        const response = await fetch(`${apiBaseUrl}/clients`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!response.ok) {
          throw new Error("Unable to load clients");
        }

        const clientList: Client[] = await response.json();
        setClients(clientList);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Unable to load clients");
      } finally {
        setLoading(false);
      }
    }

    void loadClients();
  }, []);

  async function handleCreateClient(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token) {
      window.location.replace("/login");
      return;
    }

    try {
      setSaving(true);
      setError(null);

      const response = await fetch(`${apiBaseUrl}/clients`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: form.name.trim(),
          status: form.status,
          date_of_birth: form.date_of_birth || null,
          sin: form.sin.trim() || null,
          contact_email: form.contact_email.trim() || null,
          contact_phone: form.contact_phone.trim(),
          address: form.address.trim() || null,
        }),
      });

      if (!response.ok) {
        const payload: { detail?: string } = await response.json().catch(() => ({}));
        throw new Error(payload.detail ?? "Unable to create client");
      }

      const createdClient: Client = await response.json();
      setClients((current) => [createdClient, ...current]);
      setForm({
        name: "",
        status: "Currently Active",
        date_of_birth: "",
        sin: "",
        contact_email: "",
        contact_phone: "",
        address: "",
      });
      setCreateOpen(false);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Unable to create client");
    } finally {
      setSaving(false);
    }
  }

  async function handleGenerateCredentials(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token || !credentialClientId) {
      return;
    }

    try {
      setGenerating(true);
      setError(null);

      const response = await fetch(`${apiBaseUrl}/auth/client-credentials`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ client_id: Number(credentialClientId) }),
      });

      if (!response.ok) {
        const payload: { detail?: string } = await response.json().catch(() => ({}));
        throw new Error(payload.detail ?? "Unable to generate credentials");
      }

      const credentials: GeneratedCredentials = await response.json();
      setGeneratedCredentials(credentials);
    } catch (credentialError) {
      setError(credentialError instanceof Error ? credentialError.message : "Unable to generate credentials");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <main className="page-shell">
      <div className="frame">
        <section className="panel hero-main">
          <div className="eyebrow">Manage Clients</div>
          <h1 style={{ fontSize: "clamp(2.1rem, 4vw, 3.3rem)" }}>Create and review client records.</h1>
          <p className="lede">
            Open a client record to edit or delete it. Companies are managed separately so new companies always
            attach to an existing client.
          </p>
          <div className="actions">
            <Link className="button-secondary" href="/dashboard">
              Back to dashboard
            </Link>
            <Link className="button-secondary" href="/companies/manage">
              Manage Companies
            </Link>
            <button className="button" type="button" onClick={() => setCreateOpen(true)}>
              New Client
            </button>
            <button className="button" type="button" onClick={() => setGenerateOpen(true)}>
              Generate Credentials
            </button>
          </div>
        </section>

        {error ? <p className="hint" style={{ color: "#a33", marginTop: 20 }}>{error}</p> : null}

        {createOpen && typeof document !== "undefined"
          ? createPortal(
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Create client"
                className="modal-overlay"
                onClick={() => setCreateOpen(false)}
                style={{ padding: 20 }}
              >
                <section
                  className="panel manage-entity-modal"
                  onClick={(event) => event.stopPropagation()}
                >
                  <div className="eyebrow">New client</div>
                  <h3 style={{ marginBottom: 12 }}>Create client</h3>
                  <form onSubmit={handleCreateClient} style={{ display: "grid", gap: 12 }}>
                    <div className="section-grid" style={{ marginTop: 0 }}>
                      <label className="field" style={{ marginBottom: 0 }}>
                        <span>Name</span>
                        <input required value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} />
                      </label>
                      <label className="field" style={{ marginBottom: 0 }}>
                        <span>Status</span>
                        <input value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))} />
                      </label>
                      <label className="field" style={{ marginBottom: 0 }}>
                        <span>Date of birth</span>
                        <input type="date" value={form.date_of_birth} onChange={(event) => setForm((current) => ({ ...current, date_of_birth: event.target.value }))} />
                      </label>
                      <label className="field" style={{ marginBottom: 0 }}>
                        <span>SIN</span>
                        <input
                          value={form.sin}
                          onChange={(event) => setForm((current) => ({ ...current, sin: event.target.value }))}
                          placeholder="999-999-999"
                          inputMode="numeric"
                          maxLength={11}
                        />
                      </label>
                      <label className="field" style={{ marginBottom: 0 }}>
                        <span>Contact email</span>
                        <input value={form.contact_email} onChange={(event) => setForm((current) => ({ ...current, contact_email: event.target.value }))} />
                      </label>
                      <label className="field" style={{ marginBottom: 0 }}>
                        <span>Contact phone</span>
                        <input required value={form.contact_phone} onChange={(event) => setForm((current) => ({ ...current, contact_phone: event.target.value }))} />
                      </label>
                      <label className="field" style={{ marginBottom: 0 }}>
                        <span>Address</span>
                        <input value={form.address} onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))} />
                      </label>
                    </div>
                    <div className="actions manage-entity-modal-actions">
                      <button className="button-secondary" type="button" onClick={() => setCreateOpen(false)}>
                        Cancel
                      </button>
                      <button className="button" type="submit" disabled={saving}>
                        {saving ? "Creating..." : "Create client"}
                      </button>
                    </div>
                  </form>
                </section>
              </div>,
              document.body,
            )
          : null}

        {generateOpen && typeof document !== "undefined"
          ? createPortal(
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Generate credentials"
                className="modal-overlay"
                onClick={() => setGenerateOpen(false)}
                style={{ padding: 20 }}
              >
                <section
                  className="panel"
                  onClick={(event) => event.stopPropagation()}
                  style={{ width: "min(700px, 100%)", padding: 24, boxShadow: "0 24px 60px rgba(0, 0, 0, 0.22)" }}
                >
                  <div className="actions" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                    <div>
                      <div className="eyebrow">Generate client login</div>
                      <p className="lede" style={{ marginBottom: 0 }}>
                        Pick a client to create a username and password for them.
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleGenerateCredentials} style={{ display: "grid", gap: 12 }}>
                    <label className="field" style={{ marginBottom: 0 }}>
                      <span>Client</span>
                      <select value={credentialClientId} onChange={(event) => setCredentialClientId(event.target.value)}>
                        <option value="">Select a client</option>
                        {clients.map((client) => (
                          <option key={client.id} value={client.id}>
                            {client.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    {generatedCredentials ? (
                      <div className="panel" style={{ boxShadow: "none", background: "var(--panel)" }}>
                        <p style={{ marginBottom: 8 }}><strong>Username:</strong> {generatedCredentials.username}</p>
                        <p style={{ marginBottom: 8 }}><strong>Password:</strong> {generatedCredentials.password}</p>
                        <p style={{ marginBottom: 0 }}><strong>User ID:</strong> {generatedCredentials.user_id}</p>
                      </div>
                    ) : null}

                    <div className="actions" style={{ justifyContent: "space-between", alignItems: "center" }}>
                      <button className="button" type="submit" disabled={generating}>
                        {generating ? "Generating..." : "Generate credentials"}
                      </button>
                      <button className="button-secondary" type="button" onClick={() => setGenerateOpen(false)}>
                        Close
                      </button>
                    </div>
                  </form>
                </section>
              </div>,
              document.body,
            )
          : null}

        <section className="panel" style={{ marginTop: 24, padding: 24 }}>
          <div className="eyebrow">Existing clients</div>
          {loading ? <p className="lede">Loading clients...</p> : null}
          {!loading && clients.length === 0 ? <p className="lede">No clients have been created yet.</p> : null}
          {clients.length > 0 ? (
            <>
              <div className="table-only" style={{ overflowX: "auto", marginTop: 0 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Client</th>
                    <th>Status</th>
                    <th>Date of Birth</th>
                    <th>SIN</th>
                    <th>Contact Phone</th>
                    <th>Companies</th>
                    <th>Address</th>
                  </tr>
                </thead>
                <tbody>
                  {clients.map((client) => (
                    <tr key={client.id}>
                      <td>
                        <Link className="table-company-link" href={`/clients/${client.id}`}>
                          {client.name}
                        </Link>
                      </td>
                      <td>{client.status}</td>
                      <td>{formatDate(client.date_of_birth)}</td>
                      <td>{formatSin(client.sin)}</td>
                      <td>{formatPhoneNumber(client.contact_phone)}</td>
                      <td>{client.companies.length}</td>
                      <td>{client.address ?? "Not set"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>

              <div className="mobile-only" style={{ marginTop: 0 }}>
                <div className="mobile-record-list">
                  {clients.map((client) => (
                    <article key={client.id} className="panel card mobile-record-card">
                      <h3>
                        <Link className="table-company-link" href={`/clients/${client.id}`}>
                          {client.name}
                        </Link>
                      </h3>
                      <p>Status: {client.status}</p>
                      <p>Date of birth: {formatDate(client.date_of_birth)}</p>
                      <p>SIN: {formatSin(client.sin)}</p>
                      <p>Contact phone: {formatPhoneNumber(client.contact_phone)}</p>
                      <p>Companies: {client.companies.length}</p>
                      <p>Address: {client.address ?? "Not set"}</p>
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