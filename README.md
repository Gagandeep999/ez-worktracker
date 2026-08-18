# Simplify Bookkeeping Workspace. 

This repository is a separated workspace for a bookkeeping operations tool with three deployable parts:

- `backend/` for the Python API, deployed on Render
- `frontend/` for the Node.js UI, deployed on Vercel
- `docs/` for product, data, and workflow decisions

The goal is to help a bookkeeping firm manage multiple clients, multiple companies per client, and recurring filing deadlines in one controlled system.

## Product Goals

The tool should support:

- A single admin who can create users and assign roles
- Managers who can only see the clients they are assigned to
- Users who can only see their own client file
- Company-level deadlines and filing reminders across CRA, Revenu Québec, and related agencies
- Conversation notes and work items on each client record
- Admin-only relinking of clients and companies when ownership changes

## Roles And Access

### Admin

- Can view all clients, companies, reports, reminders, notes, and audit history
- Can create accounts and choose the role
- Can promote or reassign users
- Can link and relink companies between clients
- Has one seeded login:
	- username: `gagan@ezpathconsulting.com`
	- password: `password`

### Manager

- Can only see the clients assigned to them by an admin
- Can open company detail pages for those clients
- Can add notes and work items where permitted

### User

- Can only see their own client file
- Can open the companies linked to that client
- Can view only the fields marked visible to clients

## Recommended Workflow

The cleanest onboarding flow is to create a client first with the minimum required information, then attach one or more companies right away if needed. That keeps intake fast and avoids blocking a new engagement while full data is still being collected.

Suggested order:

1. Create client with minimal profile.
2. Assign the client to the correct manager or user.
3. Add one or more companies under that client.
4. Choose the mandatory and optional filing obligations for each company.
5. Capture filing dates, reminders, notes, and document history.
6. Update ownership later through admin-only relinking if a company changes hands.

This workflow supports both new-client onboarding and later ownership changes without forcing data duplication.

## Main Data Objects

- `user`: login, role, assigned client scope, and profile fields
- `client`: the external client entity used for access control and grouping
- `company`: the operating company tied to a client
- `cra`: CRA-specific credentials and identifiers
- `revqc`: Revenu Québec-specific credentials and identifiers
- `report_requirement`: the filing template for each company
- `reminder`: due-date tracking and follow-ups
- `invoice`: billing records
- `note`: client conversation notes and work items
- `audit_log`: change history for sensitive actions

## Client Visibility Rules

The client-facing page should expose only approved fields.

Visible to client:

- Client Name
- Company Name
- Status
- Industry
- Contact Email
- Contact Phone
- Address
- CRA Business Number
- RevQc NEQ Number
- RevQc Identification Number

Hidden from client:

- CRA Corporation Key
- CRA Authorization
- CRA Manage Corporation
- RevQc ClicSequr Express Code
- RevQc ClicSequr Business User Code
- RevQc ClicSequr Business Password
- RevQc ClicSequr Authenticator Code
- RevQC Authorization

## Reporting Model

Each company should have a report checklist that can contain mandatory and optional items with frequency and filing authority.

Core filing examples:

- T2 corporate return
- CO-17 corporate return
- GST/HST filings
- Corporations Canada annual return
- REQ annual update

The company detail page now uses a fixed report catalog in a dropdown so admins can select a report title, store the next due date, and add notes for the next filing cycle.

Optional filings should be stored as nullable or disabled entries so a company can opt in only when needed.

When a report is filed, admins should be able to move the next due date forward directly from the company detail page without recreating the obligation.

## Deployment Split

- Backend code stays in `backend/` and is deployed independently on Render.
- Frontend code stays in `frontend/` and is deployed independently on Vercel.
- Shared product decisions and schema notes live in `docs/`.
- Neon is the deployment database.
- Local development can use SQL with PostgreSQL-compatible tooling.

## Migrations

All database changes should be applied through migration files so Neon stays in sync with the codebase. The migrations layer should be the only place that changes tables, indexes, and relationships.

## Next Build Steps

1. Define the database schema for users, clients, companies, and filing requirements.
2. Add authentication and role-based authorization in the backend.
3. Build the admin dashboard and client-scoped dashboards in the frontend.
4. Add client detail pages with notes and work-item entry.
5. Add migration tooling and seed the initial admin account.

## MVP Setup

The current scaffold includes:

- A FastAPI backend in `backend/` with models, JWT login, client-scoped access, migrations, and a seed script.
- A Next.js frontend in `frontend/` with a landing page, login shell, and dashboard shell.
- A seed flow that creates these accounts:
	- admin / adminpassword
	- manager / managerpassword
	- client / clientpassword

Suggested local startup:

1. Create a Python virtual environment inside `backend/`.
2. Install backend dependencies from `backend/pyproject.toml`.
3. Run the initial migration.
4. Run `python scripts/seed.py` from `backend/`.
5. Install frontend dependencies and run the Next.js app from `frontend/`.

