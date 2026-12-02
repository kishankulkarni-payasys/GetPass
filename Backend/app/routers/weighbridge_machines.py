from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import get_assigned_project_ids, get_current_user, require_admin
from app.database import get_db
from app.models import Project, User, WeighbridgeMachine
from app.schemas import WeighbridgeMachineCreate, WeighbridgeMachineOut, WeighbridgeMachineUpdate

DUPLICATE_DETAIL = "A machine with this project and machine ID, or this machine key, already exists"
PROJECT_NOT_FOUND_DETAIL = "Project not found"


def _get_project_or_404(db: Session, project_id: int) -> Project:
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail=PROJECT_NOT_FOUND_DETAIL)
    return project

router = APIRouter(
    prefix="/api/weighbridge-machines",
    tags=["weighbridge-machines"],
    dependencies=[Depends(get_current_user)],
)


@router.get("", response_model=List[WeighbridgeMachineOut])
def list_weighbridge_machines(
    project_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Every user can read this, filtered by project; setup itself is admin-only.

    A project-scoped user is further restricted to their assigned projects, even if they
    pass an out-of-scope project_id: that combination yields an empty list, not someone
    else's data.
    """
    query = db.query(WeighbridgeMachine)
    if project_id:
        query = query.filter(WeighbridgeMachine.project_id == project_id)
    project_ids = get_assigned_project_ids(current_user, db)
    if project_ids is not None:
        query = query.filter(WeighbridgeMachine.project_id.in_(project_ids))
    return query.order_by(WeighbridgeMachine.project_name, WeighbridgeMachine.machine_name).all()


@router.post("", response_model=WeighbridgeMachineOut, status_code=201, dependencies=[Depends(require_admin)])
def create_weighbridge_machine(payload: WeighbridgeMachineCreate, db: Session = Depends(get_db)):
    project = _get_project_or_404(db, payload.project_id)
    machine = WeighbridgeMachine(**payload.model_dump(), project_name=project.name)
    db.add(machine)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail=DUPLICATE_DETAIL)
    db.refresh(machine)
    return machine


@router.patch("/{machine_id}", response_model=WeighbridgeMachineOut, dependencies=[Depends(require_admin)])
def update_weighbridge_machine(machine_id: int, payload: WeighbridgeMachineUpdate, db: Session = Depends(get_db)):
    machine = db.get(WeighbridgeMachine, machine_id)
    if not machine:
        raise HTTPException(status_code=404, detail="Weighbridge machine not found")
    updates = payload.model_dump(exclude_unset=True)
    if "project_id" in updates:
        updates["project_name"] = _get_project_or_404(db, updates["project_id"]).name
    for field, value in updates.items():
        setattr(machine, field, value)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail=DUPLICATE_DETAIL)
    db.refresh(machine)
    return machine


@router.delete("/{machine_id}", status_code=204, dependencies=[Depends(require_admin)])
def delete_weighbridge_machine(machine_id: int, db: Session = Depends(get_db)):
    machine = db.get(WeighbridgeMachine, machine_id)
    if not machine:
        raise HTTPException(status_code=404, detail="Weighbridge machine not found")
    db.delete(machine)
    db.commit()
    return None
