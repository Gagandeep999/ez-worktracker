"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import Link from "next/link";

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

type Company = {
  id: number;
  name: string;
  status: string;
  industry: string | null;
  contact_phone: string | null;
  client: { id: number; name: string; contact_phone: string | null } | null;
};

type ClientCreatePayload = {
  name: string;
  status: string;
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

export default function DashboardPage() {
  const router = useRouter();
  const [label, setLabel] = useState("Loading session...");
  const [role, setRole] = useState<string | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loadingClients, setLoadingClients] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [creatingClient, setCreatingClient] = useState(false);
  const [createClientOpen, setCreateClientOpen] = useState(false);
  const [generateCredentialsOpen, setGenerateCredentialsOpen] = useState(false);
  const [generatingCredentials, setGeneratingCredentials] = useState(false);
  const [credentialClientId, setCredentialClientId] = useState<string>("");
  const [generatedCredentials, setGeneratedCredentials] = useState<GeneratedCredentials | null>(null);
  const portalTarget = typeof document !== "undefined" ? document.body : null;
  const [newClient, setNewClient] = useState<ClientCreatePayload>({
    name: "",
    status: "Currently Active",
    contact_email: "",
    contact_phone: "",
    address: "",
  });

  useEffect(() => {
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token) {
      router.replace("/login");
      return;
    }

    async function loadSessionAndClients() {
      setLoadingClients(true);
      setError(null);

      try {
        const meResponse = await fetch(`${apiBaseUrl}/auth/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!meResponse.ok) {
          throw new Error("Session expired");
        }

        const me: { username: string; role: string } = await meResponse.json();
        setLabel(`Signed in as ${me.username}`);
        setRole(me.role);

        if (me.role === "admin") {
          const [companiesResponse, clientsResponse] = await Promise.all([
            fetch(`${apiBaseUrl}/companies`, {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }),
            fetch(`${apiBaseUrl}/clients`, {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }),
          ]);

          if (!companiesResponse.ok) {
            throw new Error("Unable to load companies");
          }

          if (!clientsResponse.ok) {
            throw new Error("Unable to load clients");
          }

          const [companyList, clientList] = await Promise.all([
            companiesResponse.json() as Promise<Company[]>,
            clientsResponse.json() as Promise<Client[]>,
          ]);

          setCompanies(companyList);
          setClients(clientList);
        } else {
          const companiesResponse = await fetch(`${apiBaseUrl}/companies`, {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          });

          if (!companiesResponse.ok) {
            throw new Error("Unable to load companies");
          }

          const companyList: Company[] = await companiesResponse.json();
          setCompanies(companyList);
        }
      } catch (sessionError) {
        window.localStorage.removeItem("simplify_access_token");
        window.localStorage.removeItem("simplify_username");
        setError(sessionError instanceof Error ? sessionError.message : "Unable to load dashboard");
        router.replace("/login");
      } finally {
        setLoadingClients(false);
      }
    }

    void loadSessionAndClients();
  }, [router]);

  function signOut() {
    window.localStorage.removeItem("simplify_access_token");
    window.localStorage.removeItem("simplify_username");
    router.push("/login");
  }

  async function handleCreateClient(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token) {
      router.replace("/login");
      return;
    }

    try {
      setCreatingClient(true);
      setError(null);

      const response = await fetch(`${apiBaseUrl}/clients`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: newClient.name.trim(),
          status: newClient.status,
          contact_email: newClient.contact_email.trim() || null,
          contact_phone: newClient.contact_phone.trim(),
          address: newClient.address.trim() || null,
        }),
      });

      if (!response.ok) {
        const payload: { detail?: string } = await response.json().catch(() => ({}));
        throw new Error(payload.detail ?? "Unable to create client");
      }

      const created: Client = await response.json();
      setClients((current) => [created, ...current]);
      setNewClient({
        name: "",
        status: "Currently Active",
        contact_email: "",
        contact_phone: "",
        address: "",
      });
      setCreateClientOpen(false);
      router.push(`/clients/${created.id}`);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Unable to create client");
    } finally {
      setCreatingClient(false);
    }
  }

  async function handleGenerateCredentials(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token || !credentialClientId) {
      return;
    }

    try {
      setGeneratingCredentials(true);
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
      setGeneratingCredentials(false);
    }
  }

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
            The dashboard now loads the client list from the backend using your signed-in role, so each account
            only sees the records it is allowed to access.
          </p>
          {role === "admin" ? (
            <div className="actions">
              <button className="button" type="button" onClick={() => setCreateClientOpen(true)}>
                Add new client
              </button>
              <button className="button-secondary" type="button" onClick={() => setGenerateCredentialsOpen(true)}>
                Generate credentials
              </button>
            </div>
          ) : null}
        </section>

        <section className="panel" style={{ marginTop: 24, padding: 24 }}>
          <div className="eyebrow">Accessible data</div>
          {error ? <p className="hint" style={{ color: "#a33" }}>{error}</p> : null}
          {loadingClients ? <p className="lede">{role === "admin" ? "Loading companies..." : "Loading client files..."}</p> : null}
          {!loadingClients && role === "admin" && companies.length === 0 ? (
            <p className="lede">No companies have been created yet.</p>
          ) : null}
          {!loadingClients && role !== "admin" && companies.length === 0 ? (
            <p className="lede">No companies are currently assigned to this account.</p>
          ) : null}

          {role === "admin" ? (
            <div style={{ display: "grid", gap: 16 }}>
              <div className="section-grid" style={{ marginTop: 0 }}>
                {companies.map((company) => (
                  <Link key={company.id} href={`/companies/${company.id}`} className="client-link">
                    <article className="panel card clickable-card">
                      <h3>{company.name}</h3>
                      <p>{company.status}</p>
                      <p>{company.industry ?? "Industry not set"}</p>
                      <p>
                        Client: {company.client?.name ?? "Unknown client"}
                        {company.client?.contact_phone ? ` · ${company.client.contact_phone}` : ""}
                      </p>
                    </article>
                  </Link>
                ))}
              </div>

            </div>
          ) : (
            <div className="section-grid" style={{ marginTop: 0 }}>
              {companies.map((company) => (
                <Link key={company.id} href={`/companies/${company.id}`} className="client-link">
                  <article className="panel card clickable-card">
                    <h3>{company.name}</h3>
                    <p>{company.status}</p>
                    <p>{company.industry ?? "Industry not set"}</p>
                    <p>
                      Client: {company.client?.name ?? "Unknown client"}
                      {company.client?.contact_phone ? ` · ${company.client.contact_phone}` : ""}
                    </p>
                  </article>
                </Link>
              ))}
            </div>
          )}

          {role === "admin" && portalTarget && createClientOpen
            ? createPortal(
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Create new client"
                  onClick={() => setCreateClientOpen(false)}
                  className="modal-overlay"
                  style={{ padding: 20 }}
                >
                  <section
                    className="panel"
                    onClick={(event) => event.stopPropagation()}
                    style={{ width: "min(760px, 100%)", padding: 24, boxShadow: "0 24px 60px rgba(0, 0, 0, 0.22)" }}
                  >
                    <div className="actions" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                      <div>
                        <div className="eyebrow">Create client file</div>
                        <p className="lede" style={{ marginBottom: 0 }}>
                          Use the phone number to distinguish clients when two people have the same name.
                        </p>
                      </div>
                    </div>

                    <form onSubmit={handleCreateClient} style={{ display: "grid", gap: 12 }}>
                      <div className="section-grid" style={{ marginTop: 0 }}>
                        <label className="field" style={{ marginBottom: 0 }}>
                          <span>Client name</span>
                          <input
                            required
                            value={newClient.name}
                            onChange={(event) => setNewClient((current) => ({ ...current, name: event.target.value }))}
                            placeholder="ABC Manufacturing Inc."
                          />
                        </label>
                        <label className="field" style={{ marginBottom: 0 }}>
                          <span>Status</span>
                          <input
                            value={newClient.status}
                            onChange={(event) => setNewClient((current) => ({ ...current, status: event.target.value }))}
                          />
                        </label>
                        <label className="field" style={{ marginBottom: 0 }}>
                          <span>Contact email</span>
                          <input
                            value={newClient.contact_email}
                            onChange={(event) => setNewClient((current) => ({ ...current, contact_email: event.target.value }))}
                          />
                        </label>
                        <label className="field" style={{ marginBottom: 0 }}>
                          <span>Contact phone</span>
                          <input
                            required
                            value={newClient.contact_phone}
                            onChange={(event) => setNewClient((current) => ({ ...current, contact_phone: event.target.value }))}
                          />
                        </label>
                        <label className="field" style={{ marginBottom: 0 }}>
                          <span>Address</span>
                          <input
                            value={newClient.address}
                            onChange={(event) => setNewClient((current) => ({ ...current, address: event.target.value }))}
                          />
                        </label>
                      </div>
                      <div className="actions" style={{ marginTop: 0 }}>
                        <button className="button-secondary" type="button" onClick={() => setCreateClientOpen(false)}>
                          Cancel
                        </button>
                        <button className="button" type="submit" disabled={creatingClient}>
                          {creatingClient ? "Creating..." : "Create client"}
                        </button>
                      </div>
                    </form>
                  </section>
                </div>,
                portalTarget,
              )
            : null}

          {role === "admin" && portalTarget && generateCredentialsOpen
            ? createPortal(
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Generate client credentials"
                  onClick={() => setGenerateCredentialsOpen(false)}
                  className="modal-overlay"
                  style={{ padding: 20 }}
                >
                  <section
                    className="panel"
                    onClick={(event) => event.stopPropagation()}
                    style={{ width: "min(760px, 100%)", padding: 24, boxShadow: "0 24px 60px rgba(0, 0, 0, 0.22)" }}
                  >
                    <div className="actions" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                      <div>
                        <div className="eyebrow">Generate credentials for client</div>
                        <p className="lede" style={{ marginBottom: 0 }}>
                          Pick a client and reissue a username and password for their portal login.
                        </p>
                      </div>
                      <button className="button-secondary" type="button" onClick={() => setGenerateCredentialsOpen(false)}>
                        Close
                      </button>
                    </div>

                    <form onSubmit={handleGenerateCredentials} style={{ display: "grid", gap: 12 }}>
                      <label className="field" style={{ marginBottom: 0 }}>
                        <span>Client</span>
                        <select value={credentialClientId} onChange={(event) => setCredentialClientId(event.target.value)}>
                          <option value="">Select a client</option>
                          {clients.map((client) => (
                            <option key={client.id} value={client.id}>
                              {client.name}{client.contact_phone ? ` · ${client.contact_phone}` : ""}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button className="button" type="submit" disabled={generatingCredentials || !credentialClientId}>
                        {generatingCredentials ? "Generating..." : "Generate credentials"}
                      </button>
                    </form>

                    {generatedCredentials ? (
                      <div className="panel" style={{ padding: 16, boxShadow: "none", background: "rgba(255,255,255,0.55)", marginTop: 16 }}>
                        <p style={{ marginBottom: 8 }}>
                          Username: <strong>{generatedCredentials.username}</strong>
                        </p>
                        <p style={{ marginBottom: 0 }}>
                          Password: <strong>{generatedCredentials.password}</strong>
                        </p>
                        <p className="hint" style={{ marginBottom: 0 }}>
                          Existing passwords cannot be retrieved after creation. Reissue credentials if the user loses access.
                        </p>
                      </div>
                    ) : null}
                  </section>
                </div>,
                portalTarget,
              )
            : null}
        </section>
      </div>
    </main>
  );
}
