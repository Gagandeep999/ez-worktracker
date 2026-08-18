from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, get_database
from app.models import Client, ClientAccess, Company, CompanyCredential, CompanyRegistration, TaxAccount, User
from app.schemas import ClientCreate, ClientOut, ClientUpdate, CompanyCreate

router = APIRouter(prefix="/clients", tags=["clients"])


def _build_legacy_compat_records(company: Company, payload: CompanyCreate) -> None:
    if payload.corporation_number:
        company.registrations.append(
            CompanyRegistration(
                authority_name="Corporations Canada",
                registry_type="federal",
                jurisdiction="Federal",
                registration_number=payload.corporation_number,
                status=payload.status,
                source="legacy_company_row",
            )
        )

    if payload.cra_business_number:
        company.tax_accounts.append(
            TaxAccount(
                agency="CRA",
                jurisdiction="Federal",
                account_type="Business Number",
                account_number=payload.cra_business_number,
                required_flag=True,
                status=payload.status,
            )
        )

    if payload.revqc_neq_number or payload.revqc_identification_number:
        company.tax_accounts.append(
            TaxAccount(
                agency="Revenu Québec",
                jurisdiction="QC",
                account_type="Quebec Tax Account",
                account_number=payload.revqc_neq_number or payload.revqc_identification_number,
                required_flag=True,
                status=payload.status,
            )
        )

    for credential_kind, agency, jurisdiction, key_name, value in (
        ("cra_corporation_key", "CRA", "Federal", "corporation_key", payload.cra_corporation_key),
        ("cra_authorization", "CRA", "Federal", "authorization", payload.cra_authorization),
        ("cra_manage_corporation", "CRA", "Federal", "manage_corporation", payload.cra_manage_corporation),
        ("revqc_clicsequr_express_code", "Revenu Québec", "QC", "clicsequr_express_code", payload.revqc_clicsequr_express_code),
        ("revqc_clicsequr_business_user_code", "Revenu Québec", "QC", "business_user_code", payload.revqc_clicsequr_business_user_code),
        ("revqc_clicsequr_business_password", "Revenu Québec", "QC", "business_password", payload.revqc_clicsequr_business_password),
        ("revqc_clicsequr_authenticator_code", "Revenu Québec", "QC", "authenticator_code", payload.revqc_clicsequr_authenticator_code),
        ("revqc_authorization", "Revenu Québec", "QC", "authorization", payload.revqc_authorization),
    ):
        if value:
            company.credentials.append(
                CompanyCredential(
                    credential_kind=credential_kind,
                    agency=agency,
                    jurisdiction=jurisdiction,
                    key_name=key_name,
                    secret_value_encrypted=value,
                    is_active=True,
                )
            )


def _allowed_client_ids(db: Session, user: User) -> list[int]:
    if user.role == "admin":
        return [row[0] for row in db.query(Client.id).all()]
    if user.role == "manager":
        return [row.client_id for row in db.query(ClientAccess).filter(ClientAccess.user_id == user.id).all()]
    if user.role == "user" and user.client_id is not None:
        return [user.client_id]
    return []


@router.get("", response_model=list[ClientOut])
def list_clients(db: Session = Depends(get_database), current_user: User = Depends(get_current_user)) -> list[Client]:
    allowed_ids = _allowed_client_ids(db, current_user)
    clients = (
        db.query(Client)
        .options(joinedload(Client.companies).joinedload(Company.client))
        .filter(Client.id.in_(allowed_ids))
        .order_by(Client.name.asc())
        .all()
    )
    return clients


@router.post("", response_model=ClientOut, status_code=status.HTTP_201_CREATED)
def create_client(
    payload: ClientCreate,
    db: Session = Depends(get_database),
    current_user: User = Depends(get_current_user),
) -> Client:
    if current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only admins can create clients")

    client = Client(
        name=payload.name,
        status=payload.status,
        date_of_birth=payload.date_of_birth,
        sin=payload.sin,
        contact_email=payload.contact_email,
        contact_phone=payload.contact_phone,
        address=payload.address,
    )
    db.add(client)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unable to create client") from exc

    db.refresh(client)
    return client


@router.put("/{client_id}", response_model=ClientOut)
def update_client(
    client_id: int,
    payload: ClientUpdate,
    db: Session = Depends(get_database),
    current_user: User = Depends(get_current_user),
) -> Client:
    if current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only admins can update clients")

    client = db.query(Client).filter(Client.id == client_id).one_or_none()
    if client is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Client not found")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(client, field, value)

    db.commit()
    db.refresh(client)

    client = (
        db.query(Client)
        .options(joinedload(Client.companies).joinedload(Company.client))
        .filter(Client.id == client_id)
        .one()
    )
    return client


@router.delete("/{client_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_client(
    client_id: int,
    db: Session = Depends(get_database),
    current_user: User = Depends(get_current_user),
) -> None:
    if current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only admins can delete clients")

    client = db.query(Client).filter(Client.id == client_id).one_or_none()
    if client is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Client not found")

    db.query(ClientAccess).filter(ClientAccess.client_id == client_id).delete(synchronize_session=False)
    db.query(User).filter(User.client_id == client_id).update({User.client_id: None}, synchronize_session=False)
    db.delete(client)
    db.commit()


@router.get("/{client_id}", response_model=ClientOut)
def get_client(client_id: int, db: Session = Depends(get_database), current_user: User = Depends(get_current_user)) -> Client:
    allowed_ids = _allowed_client_ids(db, current_user)
    if client_id not in allowed_ids:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed to view this client")

    client = (
        db.query(Client)
        .options(
            joinedload(Client.companies).joinedload(Company.report_requirements),
            joinedload(Client.companies).joinedload(Company.report_records),
            joinedload(Client.companies).joinedload(Company.client),
        )
        .filter(Client.id == client_id)
        .one_or_none()
    )
    if client is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Client not found")
    return client


@router.post("/{client_id}/companies", response_model=ClientOut, status_code=status.HTTP_201_CREATED)
def create_company_under_client(
    client_id: int,
    payload: CompanyCreate,
    db: Session = Depends(get_database),
    current_user: User = Depends(get_current_user),
) -> Client:
    if current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only admins can create companies")

    if payload.client_id is not None and payload.client_id != client_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Client mismatch")

    client = db.query(Client).filter(Client.id == client_id).one_or_none()
    if client is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Client not found")

    company = Company(
        client_id=client_id,
        name=payload.name,
        corporation_number=payload.corporation_number,
        status=payload.status,
        industry=payload.industry,
        contact_email=payload.contact_email,
        contact_phone=payload.contact_phone,
        address=payload.address,
    )
    _build_legacy_compat_records(company, payload)
    db.add(company)
    db.commit()

    client = (
        db.query(Client)
        .options(
            joinedload(Client.companies).joinedload(Company.report_requirements),
            joinedload(Client.companies).joinedload(Company.report_records),
            joinedload(Client.companies).joinedload(Company.client),
        )
        .filter(Client.id == client_id)
        .one()
    )
    return client
