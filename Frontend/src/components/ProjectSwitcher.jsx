import { useLanguage } from '../context/LanguageContext'
import { useProjectFilter } from '../context/ProjectContext'
import { projectLabel } from '../utils/projects'
import Select from './ui/Select'

// Lets a project-scoped user assigned to more than one project pick which
// assigned project's entries/passes the list below shows. Renders nothing for
// admin/site_supervisor, and nothing for a scoped user with zero or one
// project, since there is then nothing to switch between.
export default function ProjectSwitcher({ id = 'project-switcher', className = '' }) {
  const { t } = useLanguage()
  const { projects, activeProjectId, setActiveProjectId, canFilterByProject } = useProjectFilter()

  if (!canFilterByProject) return null

  return (
    <label htmlFor={id} className={`flex min-w-0 flex-col gap-1 text-xs font-medium text-slate-600 ${className}`}>
      {t('projectSwitcherLabel')}
      <Select
        id={id}
        value={activeProjectId}
        onChange={(e) => setActiveProjectId(e.target.value)}
        className="w-full min-w-0"
      >
        <option value="">{t('projectSwitcherAll')}</option>
        {projects.map((project) => (
          <option key={project.id} value={project.id}>{projectLabel(project)}</option>
        ))}
      </Select>
    </label>
  )
}
