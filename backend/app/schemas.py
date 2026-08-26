from datetime import date, datetime
from enum import Enum

from pydantic import Field

from pydantic import BaseModel, ConfigDict


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class SearchResultType(str, Enum):
    CLIENT = "client"
    COMPANY = "company"


class SearchResultOut(BaseModel):
    result_type: SearchResultType
    id: int
    name: str
    phone: str | None = None
    client_id: int | None = None
    client_name: str | None = None


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    role: str
    full_name: str | None = None
    client_id: int | None = None


class ClientSummaryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    contact_phone: str | None = None


class LoginRequest(BaseModel):
    username: str
    password: str


class ClientCredentialsRequest(BaseModel):
    client_id: int


class ClientCredentialsOut(BaseModel):
    username: str
    password: str
    user_id: int
    client_id: int


class CompanyRegistrationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    company_id: int
    authority_name: str
    registry_type: str
    jurisdiction: str | None = None
    registration_number: str | None = None
    status: str | None = None
    effective_date: date | None = None
    end_date: date | None = None
    source: str | None = None
    last_verified_at: datetime | None = None


class TaxAccountOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    company_id: int
    agency: str
    jurisdiction: str | None = None
    account_type: str | None = None
    account_number: str | None = None
    required_flag: bool = False
    status: str | None = None
    filing_frequency: str | None = None
    next_due_date: date | None = None
    last_filed_date: date | None = None


class CompanyCredentialOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    company_id: int
    credential_kind: str
    agency: str | None = None
    jurisdiction: str | None = None
    key_name: str | None = None
    username: str | None = None
    secret_value_encrypted: str | None = None
    password_encrypted: str | None = None
    is_active: bool = True


class CompanyCredentialInput(BaseModel):
    id: int | None = None
    credential_kind: str
    agency: str | None = None
    jurisdiction: str | None = None
    key_name: str | None = None
    username: str | None = None
    secret_value_encrypted: str | None = None
    password_encrypted: str | None = None
    is_active: bool = True


class CompanyRegistrationInput(BaseModel):
    authority_name: str
    registry_type: str = "provincial"
    jurisdiction: str | None = None
    registration_number: str | None = None
    status: str | None = None


class CompanyAuthorizationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    company_id: int
    authority_name: str
    registry_type: str
    is_authorized: bool = False
    status: str | None = None
    notes: str | None = None


class CompanyAuthorizationInput(BaseModel):
    id: int | None = None
    authority_name: str
    registry_type: str = "registry"
    is_authorized: bool = False
    status: str | None = None
    notes: str | None = None


class CompanyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    client_id: int
    name: str
    corporation_number: str | None = None
    status: str
    industry: str | None = None
    contact_email: str | None = None
    contact_phone: str | None = None
    address: str | None = None
    cra_business_number: str | None = None
    cra_corporation_key: str | None = None
    cra_authorization: str | None = None
    cra_manage_corporation: str | None = None
    revqc_neq_number: str | None = None
    revqc_identification_number: str | None = None
    revqc_clicsequr_express_code: str | None = None
    revqc_clicsequr_business_user_code: str | None = None
    revqc_clicsequr_business_password: str | None = None
    revqc_clicsequr_authenticator_code: str | None = None
    revqc_authorization: str | None = None
    ontario_registration_number: str | None = None
    ontario_registration_status: str | None = None
    client: ClientSummaryOut | None = None
    report_requirements: list["ReportRequirementOut"] = Field(default_factory=list)
    report_records: list["ReportRecordOut"] = Field(default_factory=list)
    notes: list["NoteOut"] = Field(default_factory=list)
    registrations: list[CompanyRegistrationOut] = Field(default_factory=list)
    authorizations: list[CompanyAuthorizationOut] = Field(default_factory=list)
    tax_accounts: list[TaxAccountOut] = Field(default_factory=list)
    credentials: list[CompanyCredentialOut] = Field(default_factory=list)


class ReportRequirementOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    report_name: str
    authority: str
    frequency: str
    is_mandatory: bool
    is_active: bool
    next_due_date: date | None = None
    notes: str | None = None

class ReportRequirementCreate(BaseModel):
    report_name: str
    next_due_date: date | None = None
    notes: str | None = None

class ReportRequirementUpdate(BaseModel):
    report_name: str | None = None
    next_due_date: date | None = None
    notes: str | None = None


class ReportRecordOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    company_id: int
    company_name: str | None = None
    report_name: str
    period: str
    due_date: date | None = None
    status: str = "Not started"
    notes: str | None = None
    completed_at: datetime | None = None
    created_at: datetime


class ReportRecordCreate(BaseModel):
    company_id: int
    report_name: str
    period: str
    due_date: date | None = None
    status: str = "Not started"
    notes: str | None = None


class ReportRecordUpdate(BaseModel):
    company_id: int | None = None
    report_name: str | None = None
    period: str | None = None
    due_date: date | None = None
    status: str | None = None
    notes: str | None = None
    completed_at: datetime | None = None


class NoteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    client_id: int | None = None
    company_id: int
    created_by_user_id: int
    body: str
    created_at: datetime
    created_by_username: str | None = None


class ClientOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    status: str
    date_of_birth: date | None = None
    sin: str | None = None
    contact_email: str | None = None
    contact_phone: str | None = None
    address: str | None = None
    created_at: datetime
    companies: list[CompanyOut] = Field(default_factory=list)


class ClientUpdate(BaseModel):
    name: str | None = None
    status: str | None = None
    date_of_birth: date | None = None
    sin: str | None = None
    contact_email: str | None = None
    contact_phone: str | None = None
    address: str | None = None


class NoteCreate(BaseModel):
    body: str


class NoteUpdate(BaseModel):
    body: str


class CompanyCreate(BaseModel):
    name: str
    corporation_number: str | None = None
    status: str = "Currently Active"
    client_id: int | None = None
    industry: str | None = None
    contact_email: str | None = None
    contact_phone: str | None = None
    address: str | None = None
    cra_business_number: str | None = None
    cra_corporation_key: str | None = None
    cra_authorization: str | None = None
    cra_manage_corporation: str | None = None
    revqc_neq_number: str | None = None
    revqc_identification_number: str | None = None
    revqc_clicsequr_express_code: str | None = None
    revqc_clicsequr_business_user_code: str | None = None
    revqc_clicsequr_business_password: str | None = None
    revqc_clicsequr_authenticator_code: str | None = None
    revqc_authorization: str | None = None
    ontario_registration_number: str | None = None
    ontario_registration_status: str | None = None
    registrations: list[CompanyRegistrationInput] = Field(default_factory=list)
    authorizations: list[CompanyAuthorizationInput] = Field(default_factory=list)
    credentials: list[CompanyCredentialInput] = Field(default_factory=list)


class CompanyUpdate(BaseModel):
    name: str | None = None
    corporation_number: str | None = None
    status: str | None = None
    client_id: int | None = None
    industry: str | None = None
    contact_email: str | None = None
    contact_phone: str | None = None
    address: str | None = None
    cra_business_number: str | None = None
    cra_corporation_key: str | None = None
    cra_authorization: str | None = None
    cra_manage_corporation: str | None = None
    revqc_neq_number: str | None = None
    revqc_identification_number: str | None = None
    revqc_clicsequr_express_code: str | None = None
    revqc_clicsequr_business_user_code: str | None = None
    revqc_clicsequr_business_password: str | None = None
    revqc_clicsequr_authenticator_code: str | None = None
    revqc_authorization: str | None = None
    ontario_registration_number: str | None = None
    ontario_registration_status: str | None = None
    registrations: list[CompanyRegistrationInput] | None = None
    authorizations: list[CompanyAuthorizationInput] | None = None
    credentials: list[CompanyCredentialInput] | None = None


class ClientCreate(BaseModel):
    name: str
    status: str = "Currently Active"
    date_of_birth: date | None = None
    sin: str | None = None
    contact_email: str | None = None
    contact_phone: str
    address: str | None = None


class LearningEntryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_by_user_id: int
    body: str
    created_at: datetime
    created_by_username: str | None = None


class LearningEntryCreate(BaseModel):
    body: str


class LearningEntryUpdate(BaseModel):
    body: str


ReportRequirementOut.model_rebuild()
CompanyOut.model_rebuild()
