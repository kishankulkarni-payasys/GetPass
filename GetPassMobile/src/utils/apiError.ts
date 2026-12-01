/** Mirrors the inline helper in LoginScreen: axios error -> the backend's readable `detail` string. */
export function extractErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const detail = (error as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  if (typeof detail === 'string' && detail.length > 0) return detail;
  return fallback;
}

// Mirrors Backend/app/pass_creation.py's MACHINE_INVALID_DETAIL / MACHINE_INACTIVE_DETAIL -
// the two 403 reasons _resolve_weighbridge_machine can raise for a stale device assignment
// (the machine was deleted/deactivated, or its project_id changed, since this device was assigned).
const MACHINE_ASSIGNMENT_ERROR_DETAILS = new Set([
  'Invalid project or machine key',
  'This weighbridge machine is inactive',
]);

/** True when a createEntry() 403 means this device's stored machine assignment is stale. */
export function isStaleMachineAssignmentError(error: unknown): boolean {
  const response = (error as { response?: { status?: number; data?: { detail?: unknown } } })?.response;
  if (response?.status !== 403) return false;
  return typeof response.data?.detail === 'string' && MACHINE_ASSIGNMENT_ERROR_DETAILS.has(response.data.detail);
}
