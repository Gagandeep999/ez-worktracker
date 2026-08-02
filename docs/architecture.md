# Architecture Overview

## Purpose

This application is a bookkeeping operations platform for a firm that manages many small and medium-sized business clients. The system tracks clients, their companies, deadline-driven filings, sensitive CRA and Revenu Québec credentials, internal notes, and audit history.

## Stack

- Backend: Python API
- Frontend: Node.js web app
- Local database: SQL with PostgreSQL-compatible development setup
- Deployment database: Neon PostgreSQL
- Backend hosting: Render
- Frontend hosting: Vercel

## Domain Structure

The system should be centered around the following linked entities:

- User
- Client
- Company
- CRA profile
- Revenu Québec profile
- Filing requirement
- Reminder
- Note
- Invoice
- Audit log

## Client Versus User

These are different concepts in the system:

- Client: the bookkeeping customer organization, such as a business you manage on behalf of an external owner.
- User: a login account in your application, such as an admin, manager, or client-side person who needs access to data.

In practice, the client is the business record that stores companies, filings, notes, and deadlines. The user is the identity that signs in and is granted access to one or more clients.

Example:

- Client: ABC Manufacturing Inc.
- User: Sarah, who signs into the app and is allowed to see ABC Manufacturing Inc.

## Relationship Rules

- One client can have many companies.
- A company belongs to one client at a time.
- A client can be linked to multiple companies over time.
- Admin users can relink a company to a different client when ownership changes.
- Managers can only access the clients assigned to them.
- Users can only access their own client file.

## Suggested Workflow

The onboarding flow should be optimized for speed:

1. Create a client with minimal details.
2. Assign the right users or managers to that client.
3. Add companies.
4. Assign report obligations.
5. Add reminders and notes.
6. Expand into full company setup as information arrives.

This approach prevents intake from being blocked by incomplete records and makes it easier to start tracking deadlines immediately.

## Report Tracking

Each company should have reusable filing templates that store:

- report name
- filing authority
- frequency
- mandatory or optional flag
- active or inactive status
- due-date logic

The report list should support nullable fields for optional items so a company can leave them unset until needed.

## Security Considerations

- Sensitive tax credentials must never be exposed to client users.
- Create and promote accounts only from the admin role.
- Record sensitive updates in the audit log.
- Store passwords hashed, never in plain text.

## Notes And Work Items

Client detail pages should include a notes area for conversations, follow-ups, and internal work items. These notes should be timestamped and attributable to the user who created them.

## Open Product Decisions

- Exact backend framework choice
- Exact frontend framework choice
- Migration tool choice
- Seed data strategy for the first admin account
- Whether reminders should be task-based, date-based, or both
- Whether company reports should be editable from both company and client views