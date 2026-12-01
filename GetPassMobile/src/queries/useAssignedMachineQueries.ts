import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AssignedMachine,
  clearAssignedMachine,
  getAssignedMachine,
  saveAssignedMachine,
} from '../device/assignedMachine';
import { queryKeys } from '../api/queryKeys';

/** Reads the project + machine this device was assigned (see MachineAssignmentScreen). */
export function useAssignedMachine() {
  return useQuery({
    queryKey: queryKeys.assignedMachine(),
    queryFn: getAssignedMachine,
  });
}

export function useSetAssignedMachine() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (machine: AssignedMachine) => saveAssignedMachine(machine),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.assignedMachine() });
    },
  });
}

// Used both from the assignment screen's "clear" action and automatically when the server
// rejects a stored assignment (machine deleted/deactivated or project mismatch since it
// was assigned) - see NewEntryScreen's handling of createEntry's 403 responses.
export function useClearAssignedMachine() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => clearAssignedMachine(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.assignedMachine() });
    },
  });
}
