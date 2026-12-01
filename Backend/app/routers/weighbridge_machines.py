from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import get_current_user, require_admin
from app.database import get_db
from app.models import WeighbridgeMachine
from app.schemas import WeighbridgeMachineCreate, WeighbridgeMachineOut, WeighbridgeMachineUpdate

DUPLICATE_DETAIL = "A machine with this project and machine ID, or this machine key, already exists"

router = APIRouter(
    prefix="/api/weighbridge-machines",
    tags=["weighbridge-machines"],
    dependencies=[Depends(get_current_user)],
)


@router.get("", response_model=List[WeighbridgeMachineOut])
def list_weighbridge_machines(project_id: Optional[str] = None, db: Session = Depends(get_db)):
    """Every user can read this, filtered by project; setup itself is admin-only."""
    query = db.query(WeighbridgeMachine)
    if project_id:
        query = query.filter(WeighbridgeMachine.project_id == project_id)
    return query.order_by(WeighbridgeMachine.project_name, WeighbridgeMachine.machine_name).all()


@router.post("", response_model=WeighbridgeMachineOut, status_code=201, dependencies=[Depends(require_admin)])
def create_weighbridge_machine(payload: WeighbridgeMachineCreate, db: Session = Depends(get_db)):
    machine = WeighbridgeMachine(**payload.model_dump())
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
    for field, value in payload.model_dump(exclude_unset=True).items():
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
