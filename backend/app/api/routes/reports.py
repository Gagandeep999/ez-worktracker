from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_database
from app.models import Company, ReportRecord, User
from app.schemas import ReportRecordCreate, ReportRecordOut, ReportRecordUpdate

router = APIRouter(prefix="/reports", tags=["reports"])


def _to_report_record_out(record: ReportRecord) -> ReportRecordOut:
    return ReportRecordOut(
        id=record.id,
        company_id=record.company_id,
        company_name=record.company.name if record.company else None,
        report_name=record.report_name,
        period=record.period,
        due_date=record.due_date,
        status=record.status,
        notes=record.notes,
        completed_at=record.completed_at,
        created_at=record.created_at,
    )


@router.get("", response_model=list[ReportRecordOut])
def list_report_records(
    company_id: int | None = Query(default=None),
    db: Session = Depends(get_database),
    current_user: User = Depends(get_current_user),
) -> list[ReportRecord]:
    if current_user.role not in {"admin", "manager"}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only admins and managers can view report records")

    query = db.query(ReportRecord)
    if company_id is not None:
        query = query.filter(ReportRecord.company_id == company_id)

    records = query.order_by(ReportRecord.due_date.is_(None), ReportRecord.due_date.asc(), ReportRecord.created_at.desc()).all()
    return [_to_report_record_out(record) for record in records]


@router.get("/my", response_model=list[ReportRecordOut])
def list_my_report_records(
    db: Session = Depends(get_database),
    current_user: User = Depends(get_current_user),
) -> list[ReportRecordOut]:
    if current_user.role != "user":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This endpoint is only for client users")

    if current_user.client_id is None:
        return []

    records = (
        db.query(ReportRecord)
        .join(Company, ReportRecord.company_id == Company.id)
        .filter(Company.client_id == current_user.client_id)
        .order_by(ReportRecord.due_date.is_(None), ReportRecord.due_date.asc(), ReportRecord.created_at.desc())
        .all()
    )

    return [_to_report_record_out(record) for record in records]


@router.post("", response_model=ReportRecordOut, status_code=status.HTTP_201_CREATED)
def create_report_record(
    payload: ReportRecordCreate,
    db: Session = Depends(get_database),
    current_user: User = Depends(get_current_user),
) -> ReportRecord:
    if current_user.role not in {"admin", "manager"}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only admins and managers can create report records")

    company = db.query(Company).filter(Company.id == payload.company_id).one_or_none()
    if company is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company not found")

    if not payload.report_name.strip():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Report name is required")
    if not payload.period.strip():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Period is required")

    record = ReportRecord(
        company_id=payload.company_id,
        report_name=payload.report_name.strip(),
        period=payload.period.strip(),
        due_date=payload.due_date,
        status=payload.status or "Not started",
        notes=payload.notes.strip() if payload.notes else None,
        completed_at=None if payload.status in (None, "", "Not started", "In progress", "Overdue", "Deferred") else datetime.utcnow(),
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return _to_report_record_out(record)


@router.put("/{record_id}", response_model=ReportRecordOut)
def update_report_record(
    record_id: int,
    payload: ReportRecordUpdate,
    db: Session = Depends(get_database),
    current_user: User = Depends(get_current_user),
) -> ReportRecordOut:
    if current_user.role not in {"admin", "manager"}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only admins and managers can update report records")

    record = db.query(ReportRecord).filter(ReportRecord.id == record_id).one_or_none()
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report record not found")

    changes = payload.model_dump(exclude_unset=True)
    if "company_id" in changes:
        company = db.query(Company).filter(Company.id == changes["company_id"]).one_or_none()
        if company is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company not found")
        record.company_id = changes["company_id"]
    if "report_name" in changes:
        if not changes["report_name"].strip():
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Report name is required")
        record.report_name = changes["report_name"].strip()
    if "period" in changes:
        if not changes["period"].strip():
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Period is required")
        record.period = changes["period"].strip()
    for field in ("due_date", "notes", "completed_at"):
        if field in changes:
            value = changes[field]
            setattr(record, field, value.strip() if field == "notes" and value else value)

    if payload.status is not None:
        record.status = payload.status
        if payload.status == "Completed":
            record.completed_at = record.completed_at or datetime.utcnow()
        elif payload.status != "Completed":
            record.completed_at = None

    db.commit()
    db.refresh(record)

    return _to_report_record_out(record)


@router.delete("/{record_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_report_record(
    record_id: int,
    db: Session = Depends(get_database),
    current_user: User = Depends(get_current_user),
) -> None:
    if current_user.role not in {"admin", "manager"}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only admins and managers can delete report records")

    record = db.query(ReportRecord).filter(ReportRecord.id == record_id).one_or_none()
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report record not found")

    db.delete(record)
    db.commit()
