"""Seed sample weighbridge machines, one set per demo project, for local development.

Run from the Backend/ directory:
    python -m scripts.seed_weighbridge_machines
Safe to re-run: a machine already present for its (project_id, machine_id) is skipped.
Never run this against a production database.
"""
from app.database import Base, SessionLocal, engine
from app.models import Project, WeighbridgeMachine

# Matches the project names used by scripts/seed_demo_data.py's PROJECTS list.
SAMPLE_PROJECTS = [
    (1, "Skyline Towers"),
    (2, "Green Valley"),
]

SAMPLE_MACHINES = [
    dict(
        project_id=1, project_name="Skyline Towers",
        machine_id="WB-01", machine_name="Main Gate Weighbridge",
        machine_key="wbm_skyline_wb01_9f3a2c7e1b4d", status="active",
        location="Main Gate, Skyline Towers",
    ),
    dict(
        project_id=1, project_name="Skyline Towers",
        machine_id="WB-02", machine_name="Rear Gate Weighbridge",
        machine_key="wbm_skyline_wb02_1d6b8f40c3a7", status="active",
        location="Rear Gate, Skyline Towers",
    ),
    dict(
        project_id=2, project_name="Green Valley",
        machine_id="WB-01", machine_name="Main Entrance Weighbridge",
        machine_key="wbm_greenvalley_wb01_5e2c9a31f608", status="active",
        location="Main Entrance, Green Valley",
    ),
    dict(
        project_id=2, project_name="Green Valley",
        machine_id="WB-02", machine_name="Old Weighbridge (decommissioned)",
        machine_key="wbm_greenvalley_wb02_77ab44c9e215", status="inactive",
        location="Old Entrance, Green Valley",
    ),
]


def main():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        for project_id, name in SAMPLE_PROJECTS:
            if not db.get(Project, project_id):
                db.add(Project(id=project_id, name=name))
                print(f"  + project {project_id} ({name})")
        db.flush()

        added = 0
        for data in SAMPLE_MACHINES:
            exists = (
                db.query(WeighbridgeMachine)
                .filter(
                    WeighbridgeMachine.project_id == data["project_id"],
                    WeighbridgeMachine.machine_id == data["machine_id"],
                )
                .first()
            )
            if exists:
                print(f"  = {data['project_id']}/{data['machine_id']} already exists, skipping.")
                continue
            db.add(WeighbridgeMachine(**data))
            added += 1
            print(f"  + {data['project_id']}/{data['machine_id']} ({data['machine_name']})")
        db.commit()
        print(f"Done. Added {added} machine(s).")
    finally:
        db.close()


if __name__ == "__main__":
    main()
