# Neon live schema snapshot

This file reflects the current PostgreSQL schema currently present in Neon and verified from the live database on 2026-08-17.

## Entity relationship diagram

```mermaid
erDiagram
    USERS {
        int id
        varchar email
        varchar password_hash
        varchar full_name
        varchar role
        timestamp created_at
    }

    CLIENTS {
        int id
        varchar name
        varchar status
        varchar contact_email
        varchar contact_phone
        text address
        timestamp created_at
        date date_of_birth
        varchar sin
    }

    COMPANIES {
        int id
        int client_id
        varchar name
        varchar status
        varchar industry
        varchar contact_email
        varchar contact_phone
        text address
        varchar cra_business_number
        varchar cra_corporation_key
        varchar cra_authorization
        varchar cra_manage_corporation
        varchar revqc_neq_number
        varchar revqc_identification_number
        varchar revqc_clicsequr_express_code
        varchar revqc_clicsequr_business_user_code
        varchar revqc_clicsequr_business_password
        varchar revqc_clicsequr_authenticator_code
        varchar revqc_authorization
        timestamp created_at
        varchar corporation_number
    }

    CLIENT_ACCESS {
        int id
        int user_id
        int client_id
        int assigned_by_user_id
        timestamp created_at
    }

    REPORT_REQUIREMENTS {
        int id
        int company_id
        varchar report_name
        varchar authority
        varchar frequency
        boolean is_mandatory
        boolean is_active
        text notes
        timestamp created_at
        date next_due_date
    }

    REPORT_RECORDS {
        int id
        int company_id
        varchar report_name
        varchar period
        date due_date
        varchar status
        text notes
        timestamp completed_at
        timestamp created_at
    }

    NOTES {
        int id
        int client_id
        int company_id
        int created_by_user_id
        text body
        timestamp created_at
    }

    LEARNING_ENTRIES {
        int id
        int created_by_user_id
        text body
        timestamp created_at
    }

    AUDIT_LOGS {
        int id
        int actor_user_id
        varchar action
        varchar entity_type
        varchar entity_id
        json payload
        timestamp created_at
    }

    CLIENTS ||--o{ COMPANIES : owns
    USERS ||--o{ CLIENT_ACCESS : grants_access
    CLIENTS ||--o{ CLIENT_ACCESS : assigned_to
    COMPANIES ||--o{ REPORT_REQUIREMENTS : tracks
    COMPANIES ||--o{ REPORT_RECORDS : records
    CLIENTS ||--o{ NOTES : attached_to
    COMPANIES ||--o{ NOTES : attached_to
    USERS ||--o{ NOTES : creates
    USERS ||--o{ AUDIT_LOGS : performs
    CLIENTS ||--o{ LEARNING_ENTRIES : related_to
```

## Current live table inventory

The current live database contains these public tables:

- `alembic_version`
- `audit_logs`
- `client_access`
- `clients`
- `companies`
- `learning_entries`
- `notes`
- `report_records`
- `report_requirements`
- `users`

## Schema summary

### users
- id
- email
- password_hash
- full_name
- role
- created_at

### clients
- id
- name
- status
- contact_email
- contact_phone
- address
- created_at
- date_of_birth
- sin

### companies
- id
- client_id
- name
- status
- industry
- contact_email
- contact_phone
- address
- cra_business_number
- cra_corporation_key
- cra_authorization
- cra_manage_corporation
- revqc_neq_number
- revqc_identification_number
- revqc_clicsequr_express_code
- revqc_clicsequr_business_user_code
- revqc_clicsequr_business_password
- revqc_clicsequr_authenticator_code
- revqc_authorization
- created_at
- corporation_number

### client_access
- id
- user_id
- client_id
- assigned_by_user_id
- created_at

### report_requirements
- id
- company_id
- report_name
- authority
- frequency
- is_mandatory
- is_active
- notes
- created_at
- next_due_date

### report_records
- id
- company_id
- report_name
- period
- due_date
- status
- notes
- completed_at
- created_at

### notes
- id
- client_id
- company_id
- created_by_user_id
- body
- created_at

### learning_entries
- id
- created_by_user_id
- body
- created_at

### audit_logs
- id
- actor_user_id
- action
- entity_type
- entity_id
- payload
- created_at

## Important observation

This live schema is currently centered on:

- `clients` as the external client entity
- `companies` as the company records under a client
- `report_requirements` and `report_records` as the operational filing tracking layer
- `notes` and `audit_logs` as operational history
- `users` and `client_access` as access-control and assignment logic

The current schema does not yet model a separate registry table for federal/provincial registry memberships, nor a separate tax-account table. That is a design gap relative to the business rules discussed, but it is the live state currently reflected in Neon.
