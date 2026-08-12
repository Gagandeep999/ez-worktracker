from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_database
from app.models import LearningEntry, User
from app.schemas import LearningEntryOut, LearningEntryCreate

router = APIRouter(prefix="/learning", tags=["learning"])


def _require_admin(user: User) -> None:
    if user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admins only")


@router.get("", response_model=list[LearningEntryOut])
def list_learning(db: Session = Depends(get_database), current_user: User = Depends(get_current_user)) -> list[LearningEntry]:
    _require_admin(current_user)
    entries = db.query(LearningEntry).order_by(LearningEntry.created_at.desc()).all()
    return entries


@router.post("", response_model=LearningEntryOut, status_code=status.HTTP_201_CREATED)
def create_learning(payload: LearningEntryCreate, db: Session = Depends(get_database), current_user: User = Depends(get_current_user)) -> LearningEntry:
    _require_admin(current_user)
    entry = LearningEntry(created_by_user_id=current_user.id, body=payload.body)
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


@router.put("/{entry_id}", response_model=LearningEntryOut)
def update_learning(entry_id: int, payload: LearningEntryCreate, db: Session = Depends(get_database), current_user: User = Depends(get_current_user)) -> LearningEntry:
    _require_admin(current_user)
    entry = db.query(LearningEntry).filter(LearningEntry.id == entry_id).one_or_none()
    if entry is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Entry not found")
    entry.body = payload.body
    db.commit()
    db.refresh(entry)
    return entry


@router.delete("/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_learning(entry_id: int, db: Session = Depends(get_database), current_user: User = Depends(get_current_user)) -> None:
    _require_admin(current_user)
    entry = db.query(LearningEntry).filter(LearningEntry.id == entry_id).one_or_none()
    if entry is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Entry not found")
    db.delete(entry)
    db.commit()
