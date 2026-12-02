from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import true
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import decrypt_recoverable_password, encrypt_recoverable_password, hash_password, require_admin
from app.database import get_db
from app.models import (
    PROJECT_SCOPED_ROLES,
    GoodsReceipt,
    PassAuditLog,
    PassWeighment,
    Project,
    QualityResult,
    User,
    UserProjectAccess,
    VehicleEntry,
    VehicleEntryPhoto,
)
from app.schemas import UserCreate, UserOut, UserPasswordOut, UserUpdate

ADMIN_ROLE = "admin"
LAST_ADMIN_DETAIL = "At least one active admin is required"
INVALID_PROJECT_IDS_DETAIL = "One or more project_ids do not exist"


def _validate_project_ids(db: Session, project_ids: List[int]) -> None:
    if not project_ids:
        return
    found = db.query(Project.id).filter(Project.id.in_(project_ids)).count()
    if found != len(set(project_ids)):
        raise HTTPException(status_code=400, detail=INVALID_PROJECT_IDS_DETAIL)


def _set_project_assignments(db: Session, user: User, project_ids: List[int]) -> None:
    db.query(UserProjectAccess).filter(UserProjectAccess.user_id == user.id).delete()
    for project_id in set(project_ids):
        db.add(UserProjectAccess(user_id=user.id, project_id=project_id))

router = APIRouter(prefix="/api/users", tags=["users"], dependencies=[Depends(require_admin)])


def _is_active_admin(user: User) -> bool:
    return user.role == ADMIN_ROLE and bool(user.is_active)


def _count_other_active_admins(db: Session, user_id: int) -> int:
    return (
        db.query(User)
        .filter(User.role == ADMIN_ROLE, User.is_active == true(), User.id != user_id)
        .count()
    )


def _ensure_another_active_admin(db: Session, user: User) -> None:
    # Removing the only active admin would lock everyone out of user management.
    if _is_active_admin(user) and _count_other_active_admins(db, user.id) == 0:
        raise HTTPException(status_code=400, detail=LAST_ADMIN_DETAIL)


# Every column that points at users.id; deleting a user referenced by any of them would
# fail on the foreign key, so such users must be deactivated instead.
USER_REFERENCE_COLUMNS = (
    VehicleEntry.weighed_by_id,
    VehicleEntry.created_by_id,
    VehicleEntryPhoto.uploaded_by_id,
    PassWeighment.captured_by_id,
    QualityResult.inspected_by_id,
    GoodsReceipt.created_by_id,
    GoodsReceipt.approved_by_id,
    PassAuditLog.actor_user_id,
)


def _has_pass_records(db: Session, user_id: int) -> bool:
    return any(
        db.query(column).filter(column == user_id).first() is not None
        for column in USER_REFERENCE_COLUMNS
    )


@router.post("", response_model=UserOut, status_code=201)
def create_user(payload: UserCreate, db: Session = Depends(get_db)):
    if db.query(User).filter(User.username == payload.username).first():
        raise HTTPException(status_code=409, detail="Username already exists")
    _validate_project_ids(db, payload.project_ids)
    user = User(
        username=payload.username,
        password_hash=hash_password(payload.password),
        password_recoverable=encrypt_recoverable_password(payload.password),
        full_name=payload.full_name,
        role=payload.role,
        email=payload.email,
        contact_no=payload.contact_no,
    )
    db.add(user)
    try:
        db.flush()
        if payload.role in PROJECT_SCOPED_ROLES:
            _set_project_assignments(db, user, payload.project_ids)
        db.commit()
    except IntegrityError:
        # A concurrent request created the same username between the check and the commit.
        db.rollback()
        raise HTTPException(status_code=409, detail="Username already exists")
    db.refresh(user)
    return user


@router.get("", response_model=List[UserOut])
def list_users(db: Session = Depends(get_db)):
    return db.query(User).order_by(User.username).all()


@router.get("/{user_id}", response_model=UserOut)
def get_user(user_id: int, db: Session = Depends(get_db)):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


def _validate_user_update(db: Session, user: User, payload: UserUpdate, current_user: User) -> None:
    is_self = user.id == current_user.id
    role_changes = payload.role is not None and payload.role != user.role
    if is_self and payload.is_active is False:
        raise HTTPException(status_code=400, detail="You cannot deactivate your own account")
    if is_self and role_changes:
        raise HTTPException(status_code=400, detail="You cannot change your own role")

    loses_admin = role_changes and payload.role != ADMIN_ROLE
    deactivates = payload.is_active is False
    if loses_admin or deactivates:
        _ensure_another_active_admin(db, user)


@router.patch("/{user_id}", response_model=UserOut)
def update_user(
    user_id: int,
    payload: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    _validate_user_update(db, user, payload, current_user)
    if payload.project_ids is not None:
        _validate_project_ids(db, payload.project_ids)

    if payload.full_name is not None:
        user.full_name = payload.full_name
    if payload.role is not None:
        user.role = payload.role
    if payload.is_active is not None:
        user.is_active = payload.is_active
    if payload.email is not None:
        user.email = payload.email
    if payload.contact_no is not None:
        user.contact_no = payload.contact_no
    if payload.password:
        user.password_hash = hash_password(payload.password)
        user.password_recoverable = encrypt_recoverable_password(payload.password)
    if payload.project_ids is not None and user.role in PROJECT_SCOPED_ROLES:
        _set_project_assignments(db, user, payload.project_ids)

    db.commit()
    db.refresh(user)
    return user


@router.get("/{user_id}/password", response_model=UserPasswordOut)
def get_user_password(user_id: int, db: Session = Depends(get_db)):
    """Admin-only password recovery. Decrypts the stored recoverable password; never logs it."""
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if not user.password_recoverable:
        raise HTTPException(status_code=404, detail="No recoverable password stored for this user")
    password = decrypt_recoverable_password(user.password_recoverable)
    if password is None:
        raise HTTPException(status_code=500, detail="Stored password could not be decrypted")
    return {"password": password}


@router.delete("/{user_id}", status_code=204)
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="You cannot delete your own account")
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    _ensure_another_active_admin(db, user)
    if _has_pass_records(db, user_id):
        raise HTTPException(
            status_code=409,
            detail="This user has weighbridge records and cannot be deleted. Deactivate the account instead.",
        )
    db.delete(user)
    db.commit()
    return None
