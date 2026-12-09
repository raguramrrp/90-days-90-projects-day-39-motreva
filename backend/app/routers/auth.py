from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from ..auth import create_access_token, get_current_user, hash_password, verify_password
from ..database import get_db
from ..models import Role, User, UserPreference
from ..schemas import (
    LoginRequest,
    RegisterRequest,
    TokenResponse,
    UserOut,
    UserPreferenceOut,
    UserPreferenceUpdate,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _to_user_out(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role.name if user.role else "customer",
        preferences=UserPreferenceOut.model_validate(user.preferences) if user.preferences else UserPreferenceOut(),
    )


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> TokenResponse:
    existing = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    if existing:
        raise HTTPException(status_code=400, detail="An account with this email already exists")

    customer_role = db.query(Role).filter(Role.name == "customer").first()
    if not customer_role:
        customer_role = Role(name="customer", description="MOTRÉVA showroom customer")
        db.add(customer_role)
        db.flush()

    user = User(
        email=payload.email.lower().strip(),
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        role_id=customer_role.id,
    )
    db.add(user)
    db.flush()
    pref = UserPreference(user_id=user.id, currency="INR", render_quality="high", auto_rotate=False)
    db.add(pref)
    db.commit()

    user = db.query(User).options(joinedload(User.role), joinedload(User.preferences)).filter(User.id == user.id).one()
    token = create_access_token(user.id, user.email, user.role.name)
    return TokenResponse(access_token=token, user=_to_user_out(user))


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    user = (
        db.query(User)
        .options(joinedload(User.role), joinedload(User.preferences))
        .filter(User.email == payload.email.lower().strip(), User.is_active.is_(True))
        .first()
    )
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")

    token = create_access_token(user.id, user.email, user.role.name if user.role else "customer")
    return TokenResponse(access_token=token, user=_to_user_out(user))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)) -> UserOut:
    return _to_user_out(user)


@router.patch("/preferences", response_model=UserPreferenceOut)
def update_preferences(
    payload: UserPreferenceUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserPreferenceOut:
    pref = db.query(UserPreference).filter(UserPreference.user_id == user.id).first()
    if not pref:
        pref = UserPreference(user_id=user.id)
        db.add(pref)
    if payload.currency is not None:
        pref.currency = payload.currency.upper()
    if payload.render_quality is not None:
        pref.render_quality = payload.render_quality
    if payload.auto_rotate is not None:
        pref.auto_rotate = payload.auto_rotate
    if payload.show_fps is not None:
        pref.show_fps = payload.show_fps
    db.commit()
    db.refresh(pref)
    return UserPreferenceOut.model_validate(pref)
