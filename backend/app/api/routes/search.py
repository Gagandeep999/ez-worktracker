from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_database
from app.models import Client, ClientAccess, Company, User
from app.schemas import SearchResultOut, SearchResultType

router = APIRouter(prefix="/search", tags=["search"])


def _allowed_client_ids(db: Session, user: User) -> list[int]:
    if user.role == "admin":
        return [row[0] for row in db.query(Client.id).all()]
    if user.role == "manager":
        return [row.client_id for row in db.query(ClientAccess).filter(ClientAccess.user_id == user.id).all()]
    if user.role == "user" and user.client_id is not None:
        return [user.client_id]
    return []


def _normalized_phone_expression(column):
    value = func.coalesce(column, "")
    for character in [" ", "-", "(", ")", ".", "+"]:
        value = func.replace(value, character, "")
    return value


@router.get("", response_model=list[SearchResultOut])
def search_records(
    q: str = Query(..., min_length=1, max_length=100),
    limit: int = Query(25, ge=1, le=100),
    record_type: str = Query("all", alias="type", pattern="^(all|client|company)$"),
    db: Session = Depends(get_database),
    current_user: User = Depends(get_current_user),
) -> list[SearchResultOut]:
    query = q.strip()
    if not query:
        return []

    normalized_name_query = query.lower()
    normalized_phone_query = "".join(character for character in query if character.isdigit())
    allowed_client_ids = _allowed_client_ids(db, current_user)

    result_items: list[SearchResultOut] = []

    if record_type in {"all", "client"}:
        client_filters = [func.lower(Client.name).like(f"%{normalized_name_query}%")]
        if normalized_phone_query:
            client_filters.append(_normalized_phone_expression(Client.contact_phone).like(f"%{normalized_phone_query}%"))

        client_query = db.query(Client).filter(or_(*client_filters))
        if current_user.role != "admin":
            client_query = client_query.filter(Client.id.in_(allowed_client_ids))

        client_rows = client_query.order_by(Client.name.asc()).limit(limit).all()
        for client in client_rows:
            result_items.append(
                SearchResultOut(
                    result_type=SearchResultType.CLIENT,
                    id=client.id,
                    name=client.name,
                    phone=client.contact_phone,
                    client_id=client.id,
                    client_name=client.name,
                )
            )

    if record_type in {"all", "company"}:
        company_filters = [
            func.lower(Company.legal_name).like(f"%{normalized_name_query}%"),
            func.lower(Client.name).like(f"%{normalized_name_query}%"),
        ]
        if normalized_phone_query:
            company_filters.append(_normalized_phone_expression(Company.contact_phone).like(f"%{normalized_phone_query}%"))
            company_filters.append(_normalized_phone_expression(Client.contact_phone).like(f"%{normalized_phone_query}%"))

        company_query = (
            db.query(Company, Client)
            .join(Client, Client.id == Company.client_id)
            .filter(or_(*company_filters))
        )
        if current_user.role != "admin":
            company_query = company_query.filter(Company.client_id.in_(allowed_client_ids))

        company_rows = company_query.order_by(Company.legal_name.asc()).limit(limit).all()
        for company, client in company_rows:
            result_items.append(
                SearchResultOut(
                    result_type=SearchResultType.COMPANY,
                    id=company.id,
                    name=company.name,
                    phone=company.contact_phone or client.contact_phone,
                    client_id=client.id,
                    client_name=client.name,
                )
            )

    result_items.sort(key=lambda item: (item.name.lower(), item.id))
    return result_items[:limit]
