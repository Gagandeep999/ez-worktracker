import secrets
import string

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_database
from app.core.security import create_access_token, hash_password, verify_password
from app.models import Client, User
from app.schemas import ClientCredentialsOut, ClientCredentialsRequest, Token, UserOut

router = APIRouter(prefix="/auth", tags=["auth"])


def _generate_username(client: Client) -> str:
    slug = "".join(character.lower() if character.isalnum() else "-" for character in client.name).strip("-")
    slug = "-".join(filter(None, slug.split("-"))) or "client"
    suffix = secrets.token_hex(2)
    return f"{slug}-{client.id}-{suffix}"


def _generate_password() -> str:
    alphabet = string.ascii_letters + string.digits + "!@#$%&*"
    return "".join(secrets.choice(alphabet) for _ in range(16))


@router.post("/login", response_model=Token)
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_database)) -> Token:
    username = form_data.username.strip()
    user = db.query(User).filter(func.lower(User.username) == username.lower(), User.is_active.is_(True)).one_or_none()
    if user is None or not verify_password(form_data.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect username or password")

    token = create_access_token(subject=user.username, role=user.role)
    return Token(access_token=token)


@router.get("/me", response_model=UserOut)
def read_me(current_user: User = Depends(get_current_user)) -> User:
    return current_user


@router.post("/client-credentials", response_model=ClientCredentialsOut)
def generate_client_credentials(
    payload: ClientCredentialsRequest,
    db: Session = Depends(get_database),
    current_user: User = Depends(get_current_user),
) -> ClientCredentialsOut:
    if current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only admins can generate client credentials")

    client = db.query(Client).filter(Client.id == payload.client_id).one_or_none()
    if client is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Client not found")

    password = _generate_password()
    existing_user = db.query(User).filter(User.client_id == client.id, User.role == "user").one_or_none()
    username = _generate_username(client)

    if existing_user is None:
        existing_user = User(
            username=username,
            password_hash=hash_password(password),
            role="user",
            full_name=client.name,
            client_id=client.id,
            is_active=True,
        )
        db.add(existing_user)
    else:
        existing_user.username = username
        existing_user.password_hash = hash_password(password)
        existing_user.full_name = client.name
        existing_user.client_id = client.id
        existing_user.is_active = True

    db.commit()
    db.refresh(existing_user)

    return ClientCredentialsOut(
        username=existing_user.username,
        password=password,
        user_id=existing_user.id,
        client_id=client.id,
    )
