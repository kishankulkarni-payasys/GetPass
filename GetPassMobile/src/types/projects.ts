// Mirrors Backend/app/schemas.py's ProjectOut. Read-only reference data for the mobile app:
// GET /api/projects backs the project-name pickers on the weighbridge machine screens.
// Create/update/delete are admin-only on the web and not exposed here.
export type ProjectStatus = 'active' | 'inactive';

export interface ProjectOut {
  id: number;
  name: string;
  status: ProjectStatus;
  created_at: string;
}
