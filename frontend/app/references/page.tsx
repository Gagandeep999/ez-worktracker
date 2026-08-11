"use client";

import Link from "next/link";

const references = [
  {
    organization: "CRA",
    account: "RC - Corporation Income Tax",
    description: "Business account for corporate income tax filing and related notices.",
    link: "https://www.canada.ca/en/revenue-agency/services/e-services/digital-services-businesses/business-account/about-business-account.html",
  },
  {
    organization: "CRA",
    account: "Represent a Client",
    description: "Portal for managing client access and authorized representatives.",
    link: "https://www.canada.ca/en/revenue-agency/services/e-services/represent-a-client.html",
  },
  {
    organization: "Revenu Québec",
    account: "My Business Account",
    description: "Primary online services portal for Quebec business accounts.",
    link: "https://www.revenuquebec.ca/en/online-services/my-account-for-businesses/",
  },
  {
    organization: "Corporations Canada",
    account: "Online Filing Centre",
    description: "Federal filing portal for corporation-related submissions.",
    link: "https://ised-isde.canada.ca/site/corporations-canada/en/corporations-canada-online-filing-centre",
  },
  {
    organization: "REQ",
    account: "Search for an enterprise",
    description: "Search for registered enterprises in Quebec.",
    link: "https://www.registreentreprises.gouv.qc.ca/REQNA/GR/GR03/GR03A71.RechercheRegistre.MVC/GR03A71",
  }
];

export default function ReferencesPage() {
  return (
    <main className="page-shell">
      <div className="frame">
        <section className="panel hero-main">
          <div className="eyebrow">References</div>
          <h1 style={{ fontSize: "clamp(2.1rem, 4vw, 3.3rem)" }}>Quick links to the portals you use most.</h1>
          <p className="lede">
            Keep the main government and filing portals in one place so they are easy to reach from the dashboard.
          </p>
          <div className="actions">
            <Link className="button-secondary" href="/dashboard">
              Back to dashboard
            </Link>
          </div>
        </section>

        <section className="panel" style={{ marginTop: 24, padding: 24 }}>
          <div className="eyebrow">Portal list</div>
          <div className="table-only" style={{ overflowX: "auto", marginTop: 0 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Organization</th>
                  <th>Account</th>
                  <th>Description</th>
                  <th>Portal</th>
                </tr>
              </thead>
              <tbody>
                {references.map((reference) => (
                  <tr key={`${reference.organization}-${reference.account}`}>
                    <td>{reference.organization}</td>
                    <td>{reference.account}</td>
                    <td>{reference.description}</td>
                    <td>
                      <a className="button-secondary" href={reference.link} target="_blank" rel="noreferrer">
                        Open portal
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mobile-only" style={{ marginTop: 0 }}>
            <div className="mobile-record-list">
              {references.map((reference) => (
                <article key={`${reference.organization}-${reference.account}`} className="panel card mobile-record-card">
                  <div className="eyebrow" style={{ marginBottom: 10 }}>
                    {reference.organization}
                  </div>
                  <h3 style={{ marginBottom: 10 }}>{reference.account}</h3>
                  <p>{reference.description}</p>
                  <a className="button-secondary" href={reference.link} target="_blank" rel="noreferrer">
                    Open portal
                  </a>
                </article>
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
