from __future__ import annotations

from datetime import date, datetime, timezone

from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Integer, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.encryption import decrypt_value, encrypt_value
from app.db.base import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    username: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(32), nullable=False, default="user")
    full_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    client_id: Mapped[int | None] = mapped_column(ForeignKey("clients.id"), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    client = relationship("Client", foreign_keys=[client_id])


class LearningEntry(Base):
    __tablename__ = "learning_entries"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    created_by_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    created_by = relationship("User", foreign_keys=[created_by_user_id])
    


class Client(Base):
    __tablename__ = "clients"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="Currently Active", nullable=False)
    date_of_birth: Mapped[date | None] = mapped_column(Date, nullable=True)
    _sin_ciphertext: Mapped[str | None] = mapped_column("sin", Text, nullable=True)
    contact_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    contact_phone: Mapped[str | None] = mapped_column(String(64), nullable=True)
    address: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    companies = relationship("Company", back_populates="client", cascade="all, delete-orphan")
    notes = relationship("Note", back_populates="client", cascade="all, delete-orphan")

    @property
    def sin(self) -> str | None:
        return decrypt_value(self._sin_ciphertext)

    @sin.setter
    def sin(self, value: str | None) -> None:
        self._sin_ciphertext = encrypt_value(value)


class ClientAccess(Base):
    __tablename__ = "client_access"
    __table_args__ = (UniqueConstraint("user_id", "client_id", name="uq_user_client_access"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    client_id: Mapped[int] = mapped_column(ForeignKey("clients.id"), nullable=False)
    assigned_by_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class Company(Base):
    __tablename__ = "companies"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    client_id: Mapped[int] = mapped_column(ForeignKey("clients.id"), nullable=False, index=True)
    legal_name: Mapped[str] = mapped_column("name", String(255), nullable=False)
    corporation_number: Mapped[str | None] = mapped_column(String(64), nullable=True)
    status: Mapped[str] = mapped_column(String(32), default="Currently Active", nullable=False)
    industry: Mapped[str | None] = mapped_column(String(255), nullable=True)
    contact_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    contact_phone: Mapped[str | None] = mapped_column(String(64), nullable=True)
    address: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True, default=utc_now, onupdate=utc_now)

    @property
    def name(self) -> str:
        return self.legal_name

    @name.setter
    def name(self, value: str) -> None:
        self.legal_name = value

    @property
    def ontario_registration_number(self) -> str | None:
        registration = next((item for item in self.registrations if item.jurisdiction == "Ontario"), None)
        return registration.registration_number if registration else None

    @property
    def ontario_registration_status(self) -> str | None:
        registration = next((item for item in self.registrations if item.jurisdiction == "Ontario"), None)
        return registration.status if registration else None

    def _upsert_credential(self, credential_kind: str, agency: str, jurisdiction: str, key_name: str, value: str | None) -> None:
        credential = next((item for item in self.credentials if item.credential_kind == credential_kind), None)
        if value is None:
            if credential is not None:
                self.credentials.remove(credential)
            return
        if credential is None:
            self.credentials.append(
                CompanyCredential(
                    credential_kind=credential_kind,
                    agency=agency,
                    jurisdiction=jurisdiction,
                    key_name=key_name,
                    secret_value_encrypted=value,
                    is_active=True,
                )
            )
            return
        credential.agency = agency
        credential.jurisdiction = jurisdiction
        credential.key_name = key_name
        credential.secret_value_encrypted = value
        credential.is_active = True

    client = relationship("Client", back_populates="companies")
    report_requirements = relationship("ReportRequirement", back_populates="company", cascade="all, delete-orphan")
    report_records = relationship("ReportRecord", back_populates="company", cascade="all, delete-orphan")
    notes = relationship("Note", back_populates="company", cascade="all, delete-orphan")
    registrations = relationship("CompanyRegistration", back_populates="company", cascade="all, delete-orphan")
    authorizations = relationship("CompanyAuthorization", back_populates="company", cascade="all, delete-orphan")
    credentials = relationship("CompanyCredential", back_populates="company", cascade="all, delete-orphan")


class CompanyRegistration(Base):
    __tablename__ = "company_registrations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    company_id: Mapped[int] = mapped_column(ForeignKey("companies.id"), nullable=False, index=True)
    authority_name: Mapped[str] = mapped_column(String(255), nullable=False)
    registry_type: Mapped[str] = mapped_column(String(64), nullable=False, default="registry")
    jurisdiction: Mapped[str | None] = mapped_column(String(64), nullable=True)
    registration_number: Mapped[str | None] = mapped_column(String(128), nullable=True)
    status: Mapped[str | None] = mapped_column(String(64), nullable=True)
    effective_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    end_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    source: Mapped[str | None] = mapped_column(String(128), nullable=True)
    last_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True, default=utc_now, onupdate=utc_now)

    company = relationship("Company", back_populates="registrations")


class CompanyAuthorization(Base):
    __tablename__ = "company_authorizations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    company_id: Mapped[int] = mapped_column(ForeignKey("companies.id"), nullable=False, index=True)
    authority_name: Mapped[str] = mapped_column(String(255), nullable=False)
    registry_type: Mapped[str] = mapped_column(String(64), nullable=False, default="registry")
    is_authorized: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    status: Mapped[str | None] = mapped_column(String(64), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True, default=utc_now, onupdate=utc_now)

    company = relationship("Company", back_populates="authorizations")


class CompanyCredential(Base):
    __tablename__ = "company_credentials"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    company_id: Mapped[int] = mapped_column(ForeignKey("companies.id"), nullable=False, index=True)
    credential_kind: Mapped[str] = mapped_column(String(128), nullable=False)
    agency: Mapped[str | None] = mapped_column(String(128), nullable=True)
    jurisdiction: Mapped[str | None] = mapped_column(String(64), nullable=True)
    key_name: Mapped[str | None] = mapped_column(String(128), nullable=True)
    _username_ciphertext: Mapped[str | None] = mapped_column("username", Text, nullable=True)
    _secret_value_ciphertext: Mapped[str | None] = mapped_column("secret_value_encrypted", Text, nullable=True)
    _password_ciphertext: Mapped[str | None] = mapped_column("password_encrypted", Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True, default=utc_now, onupdate=utc_now)

    company = relationship("Company", back_populates="credentials")

    @property
    def username(self) -> str | None:
        return decrypt_value(self._username_ciphertext)

    @username.setter
    def username(self, value: str | None) -> None:
        self._username_ciphertext = encrypt_value(value)

    @property
    def secret_value_encrypted(self) -> str | None:
        return decrypt_value(self._secret_value_ciphertext)

    @secret_value_encrypted.setter
    def secret_value_encrypted(self, value: str | None) -> None:
        self._secret_value_ciphertext = encrypt_value(value)

    @property
    def password_encrypted(self) -> str | None:
        return decrypt_value(self._password_ciphertext)

    @password_encrypted.setter
    def password_encrypted(self, value: str | None) -> None:
        self._password_ciphertext = encrypt_value(value)


class ReportRequirement(Base):
    __tablename__ = "report_requirements"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    company_id: Mapped[int] = mapped_column(ForeignKey("companies.id"), nullable=False, index=True)
    report_name: Mapped[str] = mapped_column(String(255), nullable=False)
    authority: Mapped[str] = mapped_column(String(255), nullable=False)
    frequency: Mapped[str] = mapped_column(String(64), nullable=False)
    is_mandatory: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    next_due_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    company = relationship("Company", back_populates="report_requirements")


class ReportRecord(Base):
    __tablename__ = "report_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    company_id: Mapped[int] = mapped_column(ForeignKey("companies.id"), nullable=False, index=True)
    report_name: Mapped[str] = mapped_column(String(255), nullable=False)
    period: Mapped[str] = mapped_column(String(128), nullable=False)
    due_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(32), default="Not started", nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    company = relationship("Company", back_populates="report_records")


class Note(Base):
    __tablename__ = "notes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    client_id: Mapped[int | None] = mapped_column(ForeignKey("clients.id"), nullable=True, index=True)
    company_id: Mapped[int] = mapped_column(ForeignKey("companies.id"), nullable=False, index=True)
    created_by_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    client = relationship("Client", back_populates="notes")
    company = relationship("Company", back_populates="notes")
    created_by = relationship("User", foreign_keys=[created_by_user_id])

    @property
    def created_by_username(self) -> str | None:
        return self.created_by.username if self.created_by is not None else None


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    actor_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    action: Mapped[str] = mapped_column(String(255), nullable=False)
    entity_type: Mapped[str] = mapped_column(String(64), nullable=False)
    entity_id: Mapped[str] = mapped_column(String(64), nullable=False)
    payload: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
