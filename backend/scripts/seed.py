from sqlalchemy import select

from app.core.security import hash_password
from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.models import Client, ClientAccess, Company, ReportRequirement, User


def get_or_create_user(db, username: str, password: str, role: str, full_name: str | None = None) -> User:
    user = db.execute(select(User).where(User.username == username)).scalar_one_or_none()
    if user is not None:
        return user

    user = User(username=username, password_hash=hash_password(password), role=role, full_name=full_name)
    db.add(user)
    db.flush()
    return user


def get_or_create_client(db, name: str) -> Client:
    client = db.execute(select(Client).where(Client.name == name)).scalar_one_or_none()
    if client is not None:
        return client

    client = Client(
        name=name,
        status="Currently Active",
        industry="Demo Services",
        contact_email="client@example.com",
        contact_phone="555-0100",
        address="123 Demo Street",
    )
    db.add(client)
    db.flush()
    return client


def get_or_create_company(db, client: Client, name: str) -> Company:
    company = db.execute(select(Company).where(Company.name == name)).scalar_one_or_none()
    if company is not None:
        return company

    company = Company(
        client_id=client.id,
        name=name,
        status="Currently Active",
        industry="Demo Services",
        contact_email="company@example.com",
        contact_phone="555-0101",
        address="123 Demo Street, Unit 2",
        cra_business_number="123456789",
        revqc_neq_number="NEQ123456789",
        revqc_identification_number="ID123456789",
    )
    db.add(company)
    db.flush()
    return company


def main() -> None:
    Base.metadata.create_all(bind=engine)

    with SessionLocal() as db:
        admin = get_or_create_user(db, "admin", "adminpassword", "admin", "Admin User")
        manager = get_or_create_user(db, "manager", "managerpassword", "manager", "Manager User")
        client_user = get_or_create_user(db, "client", "clientpassword", "user", "Client User")

        demo_client = get_or_create_client(db, "Demo Client Ltd.")
        demo_company = get_or_create_company(db, demo_client, "Demo Operating Company Inc.")

        if client_user.client_id is None:
            client_user.client_id = demo_client.id

        access_exists = db.execute(
            select(ClientAccess).where(ClientAccess.user_id == manager.id, ClientAccess.client_id == demo_client.id)
        ).scalar_one_or_none()
        if access_exists is None:
            db.add(ClientAccess(user_id=manager.id, client_id=demo_client.id, assigned_by_user_id=admin.id))

        requirement_exists = db.execute(
            select(ReportRequirement).where(
                ReportRequirement.company_id == demo_company.id,
                ReportRequirement.report_name == "Corporate Income Tax Return (T2)",
            )
        ).scalar_one_or_none()
        if requirement_exists is None:
            db.add(
                ReportRequirement(
                    company_id=demo_company.id,
                    report_name="Corporate Income Tax Return (T2)",
                    authority="CRA",
                    frequency="Annually",
                    is_mandatory=True,
                )
            )

        db.commit()

    print("Seeded admin, manager, and client accounts.")


if __name__ == "__main__":
    main()
