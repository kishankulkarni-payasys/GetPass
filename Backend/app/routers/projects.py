from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import get_assigned_project_ids, get_current_user, require_admin
from app.database import get_db
from app.models import Project, User, VehicleEntry, WeighbridgeMachine
from app.schemas import ProjectCreate, ProjectOut, ProjectUpdate

DUPLICATE_NAME_DETAIL = "A project with this name already exists"
NOT_FOUND_DETAIL = "Project not found"
IN_USE_DETAIL = "This project has weighbridge machines or passes and cannot be deleted"

router = APIRouter(prefix="/api/projects", tags=["projects"], dependencies=[Depends(get_current_user)])


@router.get("", response_model=List[ProjectOut])
def list_projects(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Project-scoped roles only see their assigned projects (empty, not an error, if none)."""
    project_ids = get_assigned_project_ids(current_user, db)
    query = db.query(Project)
    if project_ids is not None:
        query = query.filter(Project.id.in_(project_ids))
    return query.order_by(Project.name).all()


@router.post("", response_model=ProjectOut, status_code=201, dependencies=[Depends(require_admin)])
def create_project(payload: ProjectCreate, db: Session = Depends(get_db)):
    project = Project(**payload.model_dump())
    db.add(project)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail=DUPLICATE_NAME_DETAIL)
    db.refresh(project)
    return project


@router.patch("/{project_id}", response_model=ProjectOut, dependencies=[Depends(require_admin)])
def update_project(project_id: int, payload: ProjectUpdate, db: Session = Depends(get_db)):
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail=NOT_FOUND_DETAIL)
    renamed = payload.name is not None and payload.name != project.name
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(project, field, value)
    if renamed:
        # Keep every machine's denormalized snapshot in sync with the rename.
        db.query(WeighbridgeMachine).filter(WeighbridgeMachine.project_id == project_id).update(
            {"project_name": project.name}, synchronize_session=False
        )
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail=DUPLICATE_NAME_DETAIL)
    db.refresh(project)
    return project


@router.delete("/{project_id}", status_code=204, dependencies=[Depends(require_admin)])
def delete_project(project_id: int, db: Session = Depends(get_db)):
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail=NOT_FOUND_DETAIL)
    in_use = (
        db.query(WeighbridgeMachine).filter(WeighbridgeMachine.project_id == project_id).first()
        or db.query(VehicleEntry).filter(VehicleEntry.project_id == project_id).first()
    )
    if in_use:
        raise HTTPException(status_code=409, detail=IN_USE_DETAIL)
    db.delete(project)
    db.commit()
    return None
