from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, get_database
from app.models import Client, ClientAccess, Company, CompanyAuthorization, CompanyCredential, CompanyRegistration, Note, ReportRequirement, TaxAccount, User
from app.schemas import CompanyAuthorizationInput, CompanyCreate, CompanyCredentialInput, CompanyOut, CompanyRegistrationInput, CompanyUpdate, NoteCreate, NoteOut, ReportRequirementCreate, ReportRequirementOut, ReportRequirementUpdate

router = APIRouter(prefix="/companies", tags=["companies"])

REPORT_CATALOG = [
    {"report_name": "Corporate Income Tax Return (T2)", "authority": "CRA", "frequency": "Annually", "is_mandatory": True},
    {"report_name": "Corporate Income Tax Return (CO-17)", "authority": "Revenu Québec", "frequency": "Annually", "is_mandatory": True},
    {"report_name": "GST Return (GST/HST)", "authority": "CRA / Revenu Québec", "frequency": "Monthly / Quarterly / Annually", "is_mandatory": True},
    {"report_name": "Corporations Canada Annual Return", "authority": "Corporations Canada", "frequency": "Annually", "is_mandatory": True},
    {"report_name": "Quebec Enterprise Register Annual Update (Déclaration de mise à jour annuelle)", "authority": "Registraire des entreprises du Québec (REQ)", "frequency": "Annually", "is_mandatory": True},
    {"report_name": "Payroll Remittance (RP account)", "authority": "CRA", "frequency": "Monthly / Quarterly", "is_mandatory": False},
    {"report_name": "Source Deduction Remittance", "authority": "Revenu Québec", "frequency": "Monthly / Quarterly", "is_mandatory": False},
    {"report_name": "T4 Information Return", "authority": "CRA", "frequency": "Annually", "is_mandatory": False},
    {"report_name": "RL-1 Summary + Slips", "authority": "Revenu Québec", "frequency": "Annually", "is_mandatory": False},
    {"report_name": "T4A Information Return", "authority": "CRA", "frequency": "Annually", "is_mandatory": False},
    {"report_name": "RL-2 / RL-3 / RL-24 / RL-25 slips", "authority": "Revenu Québec", "frequency": "Annually", "is_mandatory": False},
    {"report_name": "T5 Information Return", "authority": "CRA", "frequency": "Annually", "is_mandatory": False},
    {"report_name": "RL-3 Dividend Slips", "authority": "Revenu Québec", "frequency": "Annually", "is_mandatory": False},
    {"report_name": "GST/QST New Housing or special returns", "authority": "CRA / RQ", "frequency": "As required", "is_mandatory": False},
    {"report_name": "Import/Export reports", "authority": "CBSA / CRA", "frequency": "As required", "is_mandatory": False},
    {"report_name": "Information returns for foreign assets (T1135)", "authority": "CRA", "frequency": "Annually", "is_mandatory": False},
    {"report_name": "Worker reports (CNESST)", "authority": "Quebec", "frequency": "Various", "is_mandatory": False},
]

REPORT_CATALOG_BY_NAME = {item["report_name"]: item for item in REPORT_CATALOG}


def _set_ontario_registration(company: Company, number: str | None, registration_status: str | None) -> None:
    registration = next((item for item in company.registrations if item.jurisdiction == "Ontario"), None)
    if not number and not registration_status:
        if registration is not None:
            company.registrations.remove(registration)
        return
    if registration is None:
        registration = CompanyRegistration(
            authority_name="Ontario Business Registry",
            registry_type="provincial",
            jurisdiction="Ontario",
        )
        company.registrations.append(registration)
    registration.registration_number = number
    registration.status = registration_status


def _apply_ontario_registration(company: Company, payload: CompanyCreate | CompanyUpdate) -> None:
    changes = payload.model_dump(exclude_unset=True)
    if "ontario_registration_number" in changes or "ontario_registration_status" in changes:
        _set_ontario_registration(
            company,
            changes.get("ontario_registration_number", company.ontario_registration_number),
            changes.get("ontario_registration_status", company.ontario_registration_status),
        )


def _apply_registrations(company: Company, registrations: list[CompanyRegistrationInput]) -> None:
    for registration_input in registrations:
        authority_name = registration_input.authority_name.strip()
        jurisdiction = registration_input.jurisdiction.strip() if registration_input.jurisdiction else None
        if not authority_name:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Registration authority is required")
        existing = next(
            (
                item for item in company.registrations
                if item.authority_name == authority_name and item.jurisdiction == jurisdiction
            ),
            None,
        )
        if not registration_input.registration_number and not registration_input.status:
            if existing is not None:
                company.registrations.remove(existing)
            continue
        if existing is None:
            existing = CompanyRegistration(authority_name=authority_name, registry_type=registration_input.registry_type, jurisdiction=jurisdiction)
            company.registrations.append(existing)
        existing.authority_name = authority_name
        existing.registry_type = registration_input.registry_type
        existing.jurisdiction = jurisdiction
        existing.registration_number = registration_input.registration_number
        existing.status = registration_input.status


def _apply_credentials(company: Company, credentials: list[CompanyCredentialInput]) -> None:
    for credential_input in credentials:
        credential_kind = credential_input.credential_kind.strip()
        if not credential_kind:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Credential kind is required")
        existing = next((item for item in company.credentials if item.id == credential_input.id), None) if credential_input.id else None
        if existing is None:
            existing = next((item for item in company.credentials if item.credential_kind == credential_kind), None)
        if existing is None:
            existing = CompanyCredential(credential_kind=credential_kind)
            company.credentials.append(existing)
        existing.credential_kind = credential_kind
        existing.agency = credential_input.agency.strip() if credential_input.agency else None
        existing.jurisdiction = credential_input.jurisdiction.strip() if credential_input.jurisdiction else None
        existing.key_name = credential_input.key_name.strip() if credential_input.key_name else None
        existing.username = credential_input.username
        existing.secret_value_encrypted = credential_input.secret_value_encrypted
        existing.password_encrypted = credential_input.password_encrypted
        existing.is_active = credential_input.is_active


def _apply_authorizations(company: Company, authorizations: list[CompanyAuthorizationInput]) -> None:
    for authorization_input in authorizations:
        authority_name = authorization_input.authority_name.strip()
        if not authority_name:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Authorization authority is required")
        existing = next((item for item in company.authorizations if item.id == authorization_input.id), None) if authorization_input.id else None
        if existing is None:
            existing = next(
                (item for item in company.authorizations if item.authority_name == authority_name and item.registry_type == authorization_input.registry_type),
                None,
            )
        if existing is None:
            existing = CompanyAuthorization(authority_name=authority_name, registry_type=authorization_input.registry_type)
            company.authorizations.append(existing)
        existing.authority_name = authority_name
        existing.registry_type = authorization_input.registry_type
        existing.is_authorized = authorization_input.is_authorized
        existing.status = authorization_input.status
        existing.notes = authorization_input.notes


def _allowed_client_ids(db: Session, user: User) -> list[int]:
    if user.role == "admin":
        return [row[0] for row in db.query(ClientAccess.client_id).distinct().all()]
    if user.role == "manager":
        return [row.client_id for row in db.query(ClientAccess).filter(ClientAccess.user_id == user.id).all()]
    if user.role == "user" and user.client_id is not None:
        return [user.client_id]
    return []


def _catalog_entry(report_name: str) -> dict[str, object]:
    entry = REPORT_CATALOG_BY_NAME.get(report_name)
    if entry is None:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Selected report is not in the filing catalog")
    return entry


@router.get("/report-catalog")
def get_report_catalog() -> list[dict[str, object]]:
    return REPORT_CATALOG


@router.get("", response_model=list[CompanyOut])
def list_companies(db: Session = Depends(get_database), current_user: User = Depends(get_current_user)) -> list[Company]:
    client_ids = _allowed_client_ids(db, current_user)
    if current_user.role == "admin":
        companies_query = db.query(Company)
    else:
        companies_query = db.query(Company).filter(Company.client_id.in_(client_ids))

    companies = (
        companies_query
        .options(
            joinedload(Company.client),
            joinedload(Company.report_requirements),
            joinedload(Company.report_records),
            joinedload(Company.notes).joinedload(Note.created_by),
            joinedload(Company.registrations),
            joinedload(Company.tax_accounts),
            joinedload(Company.credentials),
            joinedload(Company.authorizations),
        )
        .order_by(Company.legal_name.asc())
        .all()
    )
    return companies


@router.post("", response_model=CompanyOut, status_code=status.HTTP_201_CREATED)
def create_company(
    payload: CompanyCreate,
    db: Session = Depends(get_database),
    current_user: User = Depends(get_current_user),
) -> Company:
    if current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only admins can create companies")

    if payload.client_id is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Client is required")

    client = db.query(Client).filter(Client.id == payload.client_id).one_or_none()
    if client is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Client not found")

    company = Company(
        client_id=payload.client_id,
        name=payload.name,
        corporation_number=payload.corporation_number,
        status=payload.status,
        industry=payload.industry,
        contact_email=payload.contact_email,
        contact_phone=payload.contact_phone,
        address=payload.address,
    )
    company.cra_business_number = payload.cra_business_number
    company.revqc_neq_number = payload.revqc_neq_number
    company.cra_corporation_key = payload.cra_corporation_key
    company.cra_authorization = payload.cra_authorization
    company.cra_manage_corporation = payload.cra_manage_corporation
    company.revqc_clicsequr_express_code = payload.revqc_clicsequr_express_code
    company.revqc_clicsequr_business_user_code = payload.revqc_clicsequr_business_user_code
    company.revqc_clicsequr_business_password = payload.revqc_clicsequr_business_password
    company.revqc_clicsequr_authenticator_code = payload.revqc_clicsequr_authenticator_code
    company.revqc_authorization = payload.revqc_authorization
    _apply_ontario_registration(company, payload)
    _apply_registrations(company, payload.registrations)
    _apply_credentials(company, payload.credentials)
    _apply_authorizations(company, payload.authorizations)
    db.add(company)
    db.commit()
    db.refresh(company)

    company = (
        db.query(Company)
        .options(
            joinedload(Company.client),
            joinedload(Company.report_requirements),
            joinedload(Company.report_records),
            joinedload(Company.notes).joinedload(Note.created_by),
            joinedload(Company.registrations),
            joinedload(Company.tax_accounts),
            joinedload(Company.credentials),
            joinedload(Company.authorizations),
        )
        .filter(Company.id == company.id)
        .one()
    )
    return company


@router.get("/{company_id}", response_model=CompanyOut)
def get_company(company_id: int, db: Session = Depends(get_database), current_user: User = Depends(get_current_user)) -> Company:
    company = (
        db.query(Company)
        .options(
            joinedload(Company.client),
            joinedload(Company.report_requirements),
            joinedload(Company.report_records),
            joinedload(Company.notes).joinedload(Note.created_by),
            joinedload(Company.registrations),
            joinedload(Company.tax_accounts),
            joinedload(Company.credentials),
        )
        .filter(Company.id == company_id)
        .one_or_none()
    )
    if company is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company not found")

    if current_user.role != "admin":
        client_ids = _allowed_client_ids(db, current_user)
        if company.client_id not in client_ids:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed to view this company")

    return company


@router.put("/{company_id}", response_model=CompanyOut)
def update_company(
    company_id: int,
    payload: CompanyUpdate,
    db: Session = Depends(get_database),
    current_user: User = Depends(get_current_user),
) -> Company:
    if current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only admins can update company details")

    company = db.query(Company).filter(Company.id == company_id).one_or_none()
    if company is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company not found")

    if payload.client_id is not None:
        client = db.query(Client).filter(Client.id == payload.client_id).one_or_none()
        if client is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Client not found")

    for field, value in payload.model_dump(exclude_unset=True).items():
        if field in {"ontario_registration_number", "ontario_registration_status", "registrations", "authorizations", "credentials"}:
            continue
        if field in {"cra_business_number", "cra_corporation_key", "cra_authorization", "cra_manage_corporation", "revqc_neq_number", "revqc_identification_number", "revqc_clicsequr_express_code", "revqc_clicsequr_business_user_code", "revqc_clicsequr_business_password", "revqc_clicsequr_authenticator_code", "revqc_authorization"}:
            setattr(company, field, value)
            continue
        setattr(company, field, value)

    _apply_ontario_registration(company, payload)
    if payload.registrations is not None:
        _apply_registrations(company, payload.registrations)
    if payload.authorizations is not None:
        _apply_authorizations(company, payload.authorizations)
    if payload.credentials is not None:
        _apply_credentials(company, payload.credentials)
    db.commit()
    db.refresh(company)

    company = (
        db.query(Company)
        .options(
            joinedload(Company.client),
            joinedload(Company.report_requirements),
            joinedload(Company.report_records),
            joinedload(Company.notes).joinedload(Note.created_by),
            joinedload(Company.registrations),
            joinedload(Company.tax_accounts),
            joinedload(Company.credentials),
            joinedload(Company.authorizations),
        )
        .filter(Company.id == company_id)
        .one()
    )
    return company


@router.delete("/{company_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_company(
    company_id: int,
    db: Session = Depends(get_database),
    current_user: User = Depends(get_current_user),
) -> None:
    if current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only admins can delete companies")

    company = db.query(Company).filter(Company.id == company_id).one_or_none()
    if company is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company not found")

    db.delete(company)
    db.commit()


@router.post("/{company_id}/notes", response_model=NoteOut, status_code=status.HTTP_201_CREATED)
def create_company_note(
    company_id: int,
    payload: NoteCreate,
    db: Session = Depends(get_database),
    current_user: User = Depends(get_current_user),
) -> Note:
    if current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only admins can create company notes")

    company = db.query(Company).filter(Company.id == company_id).one_or_none()
    if company is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company not found")

    note = Note(
        client_id=company.client_id,
        company_id=company_id,
        created_by_user_id=current_user.id,
        body=payload.body,
        created_by=current_user,
    )
    db.add(note)
    db.commit()
    db.refresh(note)
    return note

@router.post("/{company_id}/reports", response_model=ReportRequirementOut, status_code=status.HTTP_201_CREATED)
def create_company_report_requirement(
    company_id: int,
    payload: ReportRequirementCreate,
    db: Session = Depends(get_database),
    current_user: User = Depends(get_current_user),
) -> ReportRequirement:
    if current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only admins can create report obligations")

    company = db.query(Company).filter(Company.id == company_id).one_or_none()
    if company is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company not found")

    catalog_entry = _catalog_entry(payload.report_name)
    report_requirement = (
        db.query(ReportRequirement)
        .filter(ReportRequirement.company_id == company_id, ReportRequirement.report_name == payload.report_name)
        .one_or_none()
    )
    if report_requirement is None:
        report_requirement = ReportRequirement(
            company_id=company_id,
            report_name=payload.report_name,
            authority=catalog_entry["authority"],
            frequency=catalog_entry["frequency"],
            is_mandatory=bool(catalog_entry["is_mandatory"]),
            is_active=True,
            next_due_date=payload.next_due_date,
            notes=payload.notes,
        )
        db.add(report_requirement)
    else:
        report_requirement.authority = str(catalog_entry["authority"])
        report_requirement.frequency = str(catalog_entry["frequency"])
        report_requirement.is_mandatory = bool(catalog_entry["is_mandatory"])
        report_requirement.is_active = True
        report_requirement.next_due_date = payload.next_due_date
        report_requirement.notes = payload.notes

    db.commit()
    db.refresh(report_requirement)
    return report_requirement

@router.put("/{company_id}/reports/{report_id}", response_model=ReportRequirementOut)
def update_company_report_requirement(
    company_id: int,
    report_id: int,
    payload: ReportRequirementUpdate,
    db: Session = Depends(get_database),
    current_user: User = Depends(get_current_user),
) -> ReportRequirement:
    if current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only admins can update report obligations")

    report_requirement = (
        db.query(ReportRequirement)
        .filter(ReportRequirement.id == report_id, ReportRequirement.company_id == company_id)
        .one_or_none()
    )
    if report_requirement is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report requirement not found")

    if payload.report_name is not None:
        catalog_entry = _catalog_entry(payload.report_name)
        report_requirement.report_name = payload.report_name
        report_requirement.authority = str(catalog_entry["authority"])
        report_requirement.frequency = str(catalog_entry["frequency"])
        report_requirement.is_mandatory = bool(catalog_entry["is_mandatory"])

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(report_requirement, field, value)

    db.commit()
    db.refresh(report_requirement)
    return report_requirement