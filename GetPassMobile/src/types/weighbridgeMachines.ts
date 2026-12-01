// Mirrors Backend/app/schemas.py's WeighbridgeMachineCreate/WeighbridgeMachineUpdate/WeighbridgeMachineOut
// and the WeighbridgeMachine model (table weighbridge_machines).
export type WeighbridgeMachineStatus = 'active' | 'inactive';

export interface WeighbridgeMachineCreate {
  // project_name is not accepted by the server - it looks the name up from this id
  // (and 404s with "Project not found" if it doesn't match an existing project).
  project_id: number;
  machine_id: string;
  machine_name: string;
  machine_key: string;
  status?: WeighbridgeMachineStatus;
  location?: string | null;
}

export interface WeighbridgeMachineUpdate {
  project_id?: number;
  machine_id?: string;
  machine_name?: string;
  machine_key?: string;
  status?: WeighbridgeMachineStatus;
  location?: string | null;
}

export interface WeighbridgeMachineOut {
  id: number;
  project_id: number;
  project_name: string;
  machine_id: string;
  machine_name: string;
  machine_key: string;
  status: WeighbridgeMachineStatus;
  location?: string | null;
  created_at: string;
  updated_at: string;
}
