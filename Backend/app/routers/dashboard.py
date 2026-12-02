from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import DASHBOARD_ROLES, get_assigned_project_ids, get_current_user, require_roles
from app.dashboard_summary import build_dashboard_summary
from app.database import get_db
from app.inward_schemas import DashboardSummary
from app.models import User
from app.site_settings import site_today

# Control-tower summary (spec 8.7).
router = APIRouter(prefix="/api/dashboard", tags=["dashboard"], dependencies=[Depends(get_current_user)])

require_dashboard = require_roles(*DASHBOARD_ROLES)


@router.get("/summary", response_model=DashboardSummary)
def get_dashboard_summary(
    day: Optional[date] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_dashboard),
):
    """`day` is a site-local date (YYYY-MM-DD); defaults to today in SITE_TIMEZONE.

    store_incharge is project-scoped (admin and site_supervisor are not); its board and
    KPIs only cover its assigned projects.
    """
    project_ids = get_assigned_project_ids(current_user, db)
    return build_dashboard_summary(db, day or site_today(), project_ids)
