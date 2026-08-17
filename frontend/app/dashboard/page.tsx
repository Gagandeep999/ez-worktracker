"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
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

type SearchResult = {
  result_type: "client" | "company";
  id: number;
  name: string;
  phone: string | null;
  client_id: number | null;
  client_name: string | null;
};

function normalizePhone(value: string | null | undefined): string {
  return (value ?? "").replace(/\D/g, "");
}

export default function DashboardPage() {
  const router = useRouter();
  const [label, setLabel] = useState("Loading session...");
  const [role, setRole] = useState<string | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loadingCompanies, setLoadingCompanies] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[] | null>(null);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [warmingMessage, setWarmingMessage] = useState<string | null>("Warming up the backend... this can take a minute on first load.");

  useEffect(() => {
    const token = window.localStorage.getItem("simplify_access_token");
    if (!token) {
      router.replace("/login");
      return;
    }

    void fetch(`${apiBaseUrl}/health`, { cache: "no-store" })
      .then((response) => {
        if (response.ok) {
          setWarmingMessage(null);
        }
      })
      .catch(() => undefined);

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

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedSearchQuery(searchQuery.trim());
    }, 300);

    return () => window.clearTimeout(handle);
  }, [searchQuery]);

  useEffect(() => {
    if (debouncedSearchQuery.length < 2) {
      setSearchResults(null);
      setLoadingSearch(false);
      setSearchError(null);
      return;
    }

    const token = window.localStorage.getItem("simplify_access_token");
    if (!token) {
      router.replace("/login");
      return;
    }

    let isCancelled = false;

    async function loadSearchResults() {
      try {
        setLoadingSearch(true);
        setSearchError(null);

        const params = new URLSearchParams({
          q: debouncedSearchQuery,
          limit: "50",
          type: "all",
        });
        const response = await fetch(`${apiBaseUrl}/search?${params.toString()}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!response.ok) {
          throw new Error("Unable to search records");
        }

        const results: SearchResult[] = await response.json();
        if (!isCancelled) {
          setSearchResults(results);
        }
      } catch (loadError) {
        if (!isCancelled) {
          setSearchResults(null);
          setSearchError(loadError instanceof Error ? loadError.message : "Unable to search records");
        }
      } finally {
        if (!isCancelled) {
          setLoadingSearch(false);
        }
      }
    }

    void loadSearchResults();

    return () => {
      isCancelled = true;
    };
  }, [debouncedSearchQuery, router]);

  const filteredCompanies = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const queryPhone = normalizePhone(searchQuery);
    if (!query && !queryPhone) {
      return companies;
    }

    const hasRemoteResults = debouncedSearchQuery.length >= 2 && searchResults !== null;
    if (hasRemoteResults) {
      const matchedClientIds = new Set(
        searchResults.filter((result) => result.result_type === "client" && result.client_id !== null).map((result) => result.client_id as number),
      );
      const matchedCompanyIds = new Set(
        searchResults.filter((result) => result.result_type === "company").map((result) => result.id),
      );

      return companies.filter(
        (company) =>
          matchedCompanyIds.has(company.id) ||
          (company.client !== null && matchedClientIds.has(company.client.id)),
      );
    }

    return companies.filter((company) => {
      const companyName = company.name.toLowerCase();
      const clientName = company.client?.name.toLowerCase() ?? "";
      const companyPhone = normalizePhone(company.contact_phone);
      const clientPhone = normalizePhone(company.client?.contact_phone);

      const hasTextMatch = query ? companyName.includes(query) || clientName.includes(query) : false;
      const hasPhoneMatch = queryPhone ? companyPhone.includes(queryPhone) || clientPhone.includes(queryPhone) : false;
      return hasTextMatch || hasPhoneMatch;
    });
  }, [companies, debouncedSearchQuery, searchQuery, searchResults]);

  const clientSearchResults = useMemo(
    () => (searchResults ?? []).filter((result) => result.result_type === "client"),
    [searchResults],
  );

  const companySearchResults = useMemo(
    () => (searchResults ?? []).filter((result) => result.result_type === "company"),
    [searchResults],
  );

  const isClientUser = role === "user";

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
          {warmingMessage ? (
            <p className="hint" style={{ marginBottom: 12, color: "#a66b00" }}>{warmingMessage}</p>
          ) : null}
          <p className="lede">
            {isClientUser
              ? "Review your filing records and upcoming due dates for your assigned companies."
              : "Use the management pages to create, edit, and remove clients or companies. New companies must be linked to an existing client."}
          </p>
          {!isClientUser ? (
            <>
              <label className="field" style={{ marginTop: 12, marginBottom: 0 }}>
                <span>Search clients or companies</span>
                <input
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Type a client name, company name, or phone"
                />
              </label>
              {loadingSearch ? <p className="hint" style={{ marginTop: 8 }}>Searching...</p> : null}
              {searchError ? <p className="hint" style={{ color: "#a33", marginTop: 8 }}>{searchError}. Showing local filter results.</p> : null}
            </>
          ) : null}
          {role === "admin" || role === "manager" || role === "user" ? (
            <div className="actions">
              {role === "admin" ? (
                <>
                  <Link className="button" href="/clients/manage">
                    Manage Clients
                  </Link>
                  <Link className="button" href="/companies/manage">
                    Manage Companies
                  </Link>
                  <Link className="button" href="/reports/manage">
                    Manage Reports
                  </Link>
                  <Link className="button" href="/references">
                    References
                  </Link>
                  <Link className="button" href="/learning">
                    Learning
                  </Link>
                </>
              ) : null}

              {role === "manager" ? (
                <Link className="button" href="/reports/manage">
                  Manage Reports
                </Link>
              ) : null}

              {role === "user" ? (
                <Link className="button" href="/reports/my">
                  My Filings
                </Link>
              ) : null}
            </div>
          ) : null}
        </section>

        {isClientUser ? (
          <section className="panel" style={{ marginTop: 24, padding: 24 }}>
            <div className="eyebrow">Your companies</div>
            {error ? <p className="hint" style={{ color: "#a33" }}>{error}</p> : null}
            {loadingCompanies ? <p className="lede">Loading your companies...</p> : null}
            {!loadingCompanies && companies.length === 0 ? <p className="lede">No companies are currently assigned to this account.</p> : null}
            {!loadingCompanies && companies.length > 0 ? (
              <div className="mobile-record-list" style={{ marginTop: 8 }}>
                {companies.map((company) => (
                  <article key={company.id} className="panel card mobile-record-card" style={{ minHeight: "auto" }}>
                    <h3 style={{ marginBottom: 8 }}>{company.name}</h3>
                    <p style={{ marginBottom: 6 }}>Status: {company.status}</p>
                    <p style={{ marginBottom: 12 }}>Phone: {formatPhoneNumber(company.contact_phone ?? company.client?.contact_phone)}</p>
                    <div className="actions" style={{ marginTop: 0 }}>
                      <Link className="button-secondary table-action-button" href="/reports/my">
                        View My Filings
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            ) : null}
          </section>
        ) : (
          <section className="panel" style={{ marginTop: 24, padding: 24 }}>
            <div className="eyebrow">Accessible data</div>
            {error ? <p className="hint" style={{ color: "#a33" }}>{error}</p> : null}
            {debouncedSearchQuery.length >= 2 && searchResults !== null ? (
              <div style={{ marginBottom: 16 }}>
                <p className="lede" style={{ marginBottom: 8 }}>
                  Direct matches: {searchResults.length}
                </p>
                {searchResults.length === 0 ? <p className="hint">No direct client or company matches found.</p> : null}
                {clientSearchResults.length > 0 ? (
                  <p className="hint" style={{ marginBottom: 6 }}>
                    Clients:{" "}
                    {clientSearchResults.map((result, index) => (
                      <span key={`client-match-${result.id}`}>
                        {index > 0 ? ", " : ""}
                        <Link className="table-company-link" href={`/clients/${result.id}`}>
                          {result.name}
                        </Link>
                      </span>
                    ))}
                  </p>
                ) : null}
                {companySearchResults.length > 0 ? (
                  <p className="hint" style={{ marginBottom: 0 }}>
                    Companies:{" "}
                    {companySearchResults.map((result, index) => (
                      <span key={`company-match-${result.id}`}>
                        {index > 0 ? ", " : ""}
                        <Link className="table-company-link" href={`/companies/${result.id}`}>
                          {result.name}
                        </Link>
                      </span>
                    ))}
                  </p>
                ) : null}
              </div>
            ) : null}
            {loadingCompanies ? <p className="lede">Loading companies...</p> : null}
            {!loadingCompanies && filteredCompanies.length === 0 && searchQuery.trim() ? <p className="lede">No company rows match your search.</p> : null}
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
                  {filteredCompanies.map((company) => (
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
                {filteredCompanies.map((company) => (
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
        )}
      </div>
    </main>
  );
}