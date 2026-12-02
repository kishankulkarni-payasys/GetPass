// Mirrors Backend/app/schemas.py (UserOut) and the extra `access_token` field
// that Backend/app/routers/auth.py's /api/auth/login response adds on top of it.
export type UserRole =
  | 'admin'
  | 'security_guard'
  | 'weighbridge_operator'
  | 'store_incharge'
  | 'quality_inspector'
  | 'site_supervisor';

// Mirrors Backend/app/models.py's PROJECT_SCOPED_ROLES. Users with one of these roles only
// see the projects they're assigned (see UserCreate/UserUpdate `project_ids`); admin and
// site_supervisor are exempt and always see every project.
export const PROJECT_SCOPED_ROLES: readonly UserRole[] = [
  'security_guard',
  'weighbridge_operator',
  'store_incharge',
  'quality_inspector',
];

export function isProjectScopedRole(role: UserRole): boolean {
  return PROJECT_SCOPED_ROLES.includes(role);
}

export interface AuthUser {
  id: number;
  username: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

export interface LoginResponse extends AuthUser {
  access_token: string;
}
