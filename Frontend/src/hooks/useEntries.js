import { useQueries, useQuery } from '@tanstack/react-query'
import { getEntries } from '../api/entries'
import { entryKeys } from '../api/queryKeys'
import { useLanguage } from '../context/LanguageContext'
import { useProjectFilter } from '../context/ProjectContext'
import { apiErrorDetail, translateApiDetail } from '../i18n/apiErrors'

const LOAD_ERROR_KEY = 'errorLoadEntries'

// Merges in the project a scoped user picked with the project switcher, so
// every screen built on these hooks (Entry Log, Gate-out, Weighbridge) filters
// consistently without each caller wiring it in separately.
function withActiveProject(filters, activeProjectId) {
  return activeProjectId ? { ...filters, project_id: activeProjectId } : filters
}

export function useEntries(filters = {}) {
  const { t } = useLanguage()
  const { activeProjectId } = useProjectFilter()
  const scopedFilters = withActiveProject(filters, activeProjectId)
  const query = useQuery({
    queryKey: entryKeys.list(scopedFilters),
    queryFn: () => getEntries(scopedFilters),
  })

  const error = query.isError ? translateApiDetail(apiErrorDetail(query.error), t, LOAD_ERROR_KEY) : null
  return { entries: query.data ?? [], loading: query.isFetching, error, refresh: query.refetch }
}

// Several filtered lists loaded together, e.g. the Gate-out groups:
//   useEntryGroups({ ready: { state: 'GRN_APPROVED' }, waiting: { state: 'GATE_IN' } })
// returns { groups: { ready: [...], waiting: [...] }, loading, error, refresh }.
// The API takes one `state` per request in this app, so each group is its own query,
// run together so one group's slow answer does not hold back the others.
export function useEntryGroups(groupFilters, errorFallbackKey = LOAD_ERROR_KEY) {
  const { t } = useLanguage()
  const { activeProjectId } = useProjectFilter()
  const names = Object.keys(groupFilters)
  const results = useQueries({
    queries: names.map((name) => {
      const scopedFilters = withActiveProject(groupFilters[name], activeProjectId)
      return {
        queryKey: entryKeys.list(scopedFilters),
        queryFn: () => getEntries(scopedFilters),
      }
    }),
  })

  const groups = Object.fromEntries(names.map((name, index) => [name, results[index].data ?? []]))
  const loading = results.some((result) => result.isFetching)
  const failed = results.find((result) => result.isError)
  const error = failed ? translateApiDetail(apiErrorDetail(failed.error), t, errorFallbackKey) : null
  const refresh = () => results.forEach((result) => result.refetch())

  return { groups, loading, error, refresh }
}
