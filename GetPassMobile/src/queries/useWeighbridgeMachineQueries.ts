import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createWeighbridgeMachine,
  deleteWeighbridgeMachine,
  listWeighbridgeMachines,
  updateWeighbridgeMachine,
} from '../api/weighbridgeMachines';
import { WeighbridgeMachineCreate, WeighbridgeMachineUpdate } from '../types/weighbridgeMachines';
import { queryKeys } from '../api/queryKeys';

export function useWeighbridgeMachineList(projectId?: number, enabled = true) {
  return useQuery({
    queryKey: [...queryKeys.weighbridgeMachineList(), projectId ?? null],
    queryFn: () => listWeighbridgeMachines(projectId),
    enabled,
  });
}

// Mutations invalidate rather than patch the cache directly: the list is filterable by
// project_id, so several differently-keyed lists can be cached at once.
export function useCreateWeighbridgeMachine() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: WeighbridgeMachineCreate) => createWeighbridgeMachine(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.weighbridgeMachineList() });
    },
  });
}

export function useUpdateWeighbridgeMachine() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ machineId, payload }: { machineId: number; payload: WeighbridgeMachineUpdate }) =>
      updateWeighbridgeMachine(machineId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.weighbridgeMachineList() });
    },
  });
}

export function useDeleteWeighbridgeMachine() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (machineId: number) => deleteWeighbridgeMachine(machineId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.weighbridgeMachineList() });
    },
  });
}
