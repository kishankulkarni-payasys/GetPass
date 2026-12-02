import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getProjects } from '../api/projects'
import { projectKeys } from '../api/queryKeys'
import { isProjectScopedRole } from '../navigation/navItems'
import { useAuth } from './AuthContext'

const ProjectContext = createContext(null)

// GET /api/projects already scopes the list to the signed-in user (every
// project for admin/site_supervisor, only assigned ones for the rest), so one
// fetch here serves both the Users page's project picker and the entry/pass/
// weighbridge screens' project switcher below.
export function ProjectProvider({ children }) {
  const { user } = useAuth()
  const [activeProjectId, setActiveProjectId] = useState('')

  const projectsQuery = useQuery({
    queryKey: projectKeys.list(),
    queryFn: getProjects,
    enabled: Boolean(user),
  })
  const projects = projectsQuery.data ?? []

  // Gate devices are shared: the next person to sign in starts unfiltered.
  useEffect(() => {
    setActiveProjectId('')
  }, [user?.id])

  // Only a project-scoped user assigned to more than one project needs to
  // switch between them; everyone else already sees everything the API returns.
  const canFilterByProject = Boolean(user) && isProjectScopedRole(user.role) && projects.length > 1

  const value = useMemo(
    () => ({
      projects,
      projectsLoading: projectsQuery.isFetching,
      activeProjectId: canFilterByProject ? activeProjectId : '',
      setActiveProjectId,
      canFilterByProject,
    }),
    [projects, projectsQuery.isFetching, activeProjectId, canFilterByProject],
  )

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>
}

export function useProjectFilter() {
  return useContext(ProjectContext)
}
