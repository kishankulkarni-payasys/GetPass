import { useQuery } from '@tanstack/react-query'
import { getEntries } from '../api/entries'
import { entryKeys } from '../api/queryKeys'
import { useProjectFilter } from '../context/ProjectContext'
import { apiErrorDetail } from '../i18n/apiErrors'

// Loads GET /entries for the given filters.
// `errorDetail` is the server's text (or null with `failed` true), translated by the screen.
export function usePassList(filters) {
  const { activeProjectId } = useProjectFilter()
  // The project a scoped user picked with the project switcher narrows the
  // list the same way as any other filter (e.g. the Weighbridge on-site view).
  const scopedFilters = activeProjectId ? { ...filters, project_id: activeProjectId } : filters
  const query = useQuery({
    queryKey: entryKeys.list(scopedFilters),
    queryFn: () => getEntries(scopedFilters),
  })

  return {
    passes: query.data ?? [],
    loading: query.isFetching,
    failed: query.isError,
    errorDetail: query.isError ? apiErrorDetail(query.error) : null,
    refresh: query.refetch,
  }
}
