import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * The weighbridge project + machine this physical device is assigned to. Picked once (see
 * MachineAssignmentScreen) and then attached to every gate-in request automatically
 * (Backend/app/pass_creation.py's _resolve_weighbridge_machine requires project_id +
 * machine_key on every POST /entries). Not sensitive - stored like the cached user profile
 * in ../auth/tokenStorage.ts, not the keychain.
 */
const ASSIGNED_MACHINE_KEY = 'getpass.assignedMachine';

export interface AssignedMachine {
  project_id: number;
  project_name: string;
  machine_key: string;
  machine_name: string;
}

export async function getAssignedMachine(): Promise<AssignedMachine | null> {
  const raw = await AsyncStorage.getItem(ASSIGNED_MACHINE_KEY);
  return raw ? (JSON.parse(raw) as AssignedMachine) : null;
}

export async function saveAssignedMachine(machine: AssignedMachine): Promise<void> {
  await AsyncStorage.setItem(ASSIGNED_MACHINE_KEY, JSON.stringify(machine));
}

export async function clearAssignedMachine(): Promise<void> {
  await AsyncStorage.removeItem(ASSIGNED_MACHINE_KEY);
}
