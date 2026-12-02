"""Enforces project-wise access scoping for PROJECT_SCOPED_ROLES (see app.models).

Call app.auth.get_assigned_project_ids(user, db) once per request to get the caller's
`project_ids` (None means unrestricted - admin/site_supervisor), then use the helpers
below to filter lists and gate single-record access.

Read access keeps a carve-out: a scoped user can still see a record they personally
created or acted on, even if it belongs to a project they are no longer assigned to.
Write actions do not get that carve-out - they always require the record's project to
be in the user's *current* assignment.
"""

from typing import Optional, Sequence

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models import VehicleEntry

OUT_OF_SCOPE_DETAIL = "This record is outside your assigned projects"


def is_entry_in_scope(entry: VehicleEntry, project_ids: Optional[Sequence[int]]) -> bool:
    """True when the user's scope covers this entry's project, or the user is unrestricted."""
    if project_ids is None:
        return True
    return entry.project_id is not None and entry.project_id in project_ids


def user_has_history_on_entry(entry: VehicleEntry, user_id: int) -> bool:
    """True if this user personally created or acted on this entry at any point."""
    if entry.created_by_id == user_id or entry.weighed_by_id == user_id:
        return True
    if any(photo.uploaded_by_id == user_id for photo in entry.photos):
        return True
    if any(weighment.captured_by_id == user_id for weighment in entry.weighments):
        return True
    if entry.goods_receipt is not None and entry.goods_receipt.created_by_id == user_id:
        return True
    if any(result.inspected_by_id == user_id for result in entry.quality_results):
        return True
    return False


def ensure_entry_readable(entry: VehicleEntry, user_id: int, project_ids: Optional[Sequence[int]]) -> None:
    """403s unless the entry is in scope or part of the user's own history."""
    if is_entry_in_scope(entry, project_ids):
        return
    if user_has_history_on_entry(entry, user_id):
        return
    raise HTTPException(status_code=403, detail=OUT_OF_SCOPE_DETAIL)


def ensure_entry_writable(entry: VehicleEntry, project_ids: Optional[Sequence[int]]) -> None:
    """403s unless the entry's project is in the user's current assignment.

    No history carve-out: past involvement with a pass does not authorize new actions
    on it once the user is no longer assigned to its project.
    """
    if is_entry_in_scope(entry, project_ids):
        return
    raise HTTPException(status_code=403, detail=OUT_OF_SCOPE_DETAIL)


def filter_entries_by_scope(query, project_ids: Optional[Sequence[int]]):
    """Applies project-scope filtering to a VehicleEntry query for list/browse endpoints.

    `project_ids` of None leaves the query untouched (unrestricted role). An empty list
    (assigned role with no projects yet) correctly yields no rows via `.in_([])`.
    """
    if project_ids is None:
        return query
    return query.filter(VehicleEntry.project_id.in_(project_ids))
