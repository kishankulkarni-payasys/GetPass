import { useQuery } from '@tanstack/react-query';
import { listProjects } from '../api/projects';
import { queryKeys } from '../api/queryKeys';

/** Reference list for the project-name pickers on the weighbridge machine screens. */
export function useProjectList() {
  return useQuery({
    queryKey: queryKeys.projectList(),
    queryFn: listProjects,
  });
}
