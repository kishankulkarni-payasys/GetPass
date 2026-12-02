import apiClient from './client'

// Admin and site_supervisor get every project back; a project-scoped role
// (security_guard, weighbridge_operator, store_incharge, quality_inspector)
// gets only the projects it is assigned to (an empty list is valid, not an error).
export async function getProjects() {
  const response = await apiClient.get('/projects')
  return response.data
}
