from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import create_access_token, hash_password, verify_password
from app.models import StudentProfile, User
from app.schemas.auth import LoginRequest, RegisterRequest, StudentProfileUpdate, TokenResponse, UserOut


def register_user(db: Session, payload: RegisterRequest) -> TokenResponse:
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        )

    user = User(
        email=payload.email.lower(),
        full_name=payload.full_name.strip(),
        hashed_password=hash_password(payload.password),
        is_active=True,
    )
    db.add(user)
    db.flush()

    profile = StudentProfile(
        user_id=user.id,
        branch=payload.branch,
        year=payload.year,
        skills=[],
        daily_study_hours=payload.daily_study_hours,
    )
    db.add(profile)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.email)
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


def login_user(db: Session, payload: LoginRequest) -> TokenResponse:
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is disabled",
        )

    token = create_access_token(user.id, user.email)
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


def update_profile(db: Session, user: User, payload: StudentProfileUpdate) -> UserOut:
    profile = db.query(StudentProfile).filter(StudentProfile.user_id == user.id).first()
    if not profile:
        profile = StudentProfile(user_id=user.id)
        db.add(profile)

    if payload.branch is not None:
        profile.branch = payload.branch
    if payload.year is not None:
        profile.year = payload.year
    if payload.skills is not None:
        profile.skills = payload.skills
    if payload.goals is not None:
        profile.goals = payload.goals
    if payload.daily_study_hours is not None:
        profile.daily_study_hours = payload.daily_study_hours

    db.commit()
    db.refresh(user)
    return UserOut.model_validate(user)
