// Mirrors the mobile app's labelFor (ProjectSelect.tsx): an inactive project
// still needs to be shown so an existing assignment or filter stays legible,
// just marked so it reads differently from an active one.
export function projectLabel(project) {
  return project.status === 'inactive' ? `${project.name} (inactive)` : project.name
}
