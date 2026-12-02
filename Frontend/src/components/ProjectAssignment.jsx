import { useLanguage } from '../context/LanguageContext'
import { useProjectFilter } from '../context/ProjectContext'
import { isProjectScopedRole } from '../navigation/navItems'
import { projectLabel } from '../utils/projects'

// Project checkboxes for a project-scoped role (security_guard,
// weighbridge_operator, store_incharge, quality_inspector) in the Add/Edit
// User form and the Users list. Renders nothing for admin/site_supervisor,
// who already see every project and need no assignment.
export default function ProjectAssignment({ role, selectedIds, onChange, idPrefix, showLabel = true }) {
  const { t } = useLanguage()
  const { projects, projectsLoading } = useProjectFilter()

  if (!isProjectScopedRole(role)) return null

  const toggleProject = (projectId) => {
    const next = selectedIds.includes(projectId)
      ? selectedIds.filter((id) => id !== projectId)
      : [...selectedIds, projectId]
    onChange(next)
  }

  return (
    <fieldset className="col-span-full flex min-w-0 flex-col gap-1">
      {showLabel && <legend className="text-xs font-medium text-slate-600">{t('usersProjectsLabel')}</legend>}
      {projectsLoading ? (
        <p className="m-0 text-xs text-slate-500">{t('usersProjectsLoading')}</p>
      ) : projects.length === 0 ? (
        <p className="m-0 text-xs text-slate-500">{t('usersProjectsEmpty')}</p>
      ) : (
        <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-300 p-2">
          {projects.map((project) => {
            const checkboxId = `${idPrefix}-project-${project.id}`
            return (
              <label key={project.id} htmlFor={checkboxId} className="flex items-center gap-2 py-1 text-sm text-slate-700">
                <input
                  id={checkboxId}
                  type="checkbox"
                  checked={selectedIds.includes(project.id)}
                  onChange={() => toggleProject(project.id)}
                  className="h-4 w-4 shrink-0"
                />
                <span className="truncate">{projectLabel(project)}</span>
              </label>
            )
          })}
        </div>
      )}
      {!projectsLoading && projects.length > 0 && selectedIds.length === 0 && (
        <p className="m-0 text-xs text-gp-warn-ink">{t('usersProjectsNoneWarning')}</p>
      )}
    </fieldset>
  )
}
