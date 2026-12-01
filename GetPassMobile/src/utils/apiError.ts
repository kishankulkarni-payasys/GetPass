/**
 * Axios error -> a readable message: the backend's `detail` string when there was a response,
 * an offline-aware message when the request was sent but never got one (no connectivity /
 * backend unreachable - `error.request` is set but `error.response` is not), or the fallback.
 */
export function extractErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const detail = (error as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  if (typeof detail === 'string' && detail.length > 0) return detail;
  if ((error as { request?: unknown })?.request) {
    return 'Cannot reach the server. Check that your phone and computer are on the same Wi-Fi network.';
  }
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
