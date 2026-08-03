"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

type Client = {
  id: number;
  name: string;
  status: string;
  industry: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  address: string | null;
  companies: Array<{ id: number; name: string; status: string }>;
};

type ClientForm = {
  name: string;
  status: string;
  contact_email: string;
  contact_phone: string;
  address: string;
};

export default function ManageClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<ClientForm>({
    name: "",
    status: "Currently Active",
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
        contact_email: "",
        contact_phone: "",
        address: "",
      });
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Unable to create client");
    } finally {
      setSaving(false);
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
          </div>
        </section>

        {error ? <p className="hint" style={{ color: "#a33", marginTop: 20 }}>{error}</p> : null}

        <section className="panel" style={{ marginTop: 24, padding: 24 }}>
          <h3>Create client</h3>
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
            <button className="button" type="submit" disabled={saving}>
              {saving ? "Creating..." : "Create client"}
            </button>
          </form>
        </section>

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
                      <td>{client.contact_phone ?? "No phone set"}</td>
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
                      <p>Contact phone: {client.contact_phone ?? "No phone set"}</p>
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