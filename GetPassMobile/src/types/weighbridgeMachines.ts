// Mirrors Backend/app/schemas.py's WeighbridgeMachineCreate/WeighbridgeMachineUpdate/WeighbridgeMachineOut
// and the WeighbridgeMachine model (table weighbridge_machines).
export type WeighbridgeMachineStatus = 'active' | 'inactive';

export interface WeighbridgeMachineCreate {
  project_id: string;
  project_name: string;
  machine_id: string;
  machine_name: string;
  machine_key: string;
  status?: WeighbridgeMachineStatus;
  location?: string | null;
}

export interface WeighbridgeMachineUpdate {
  project_id?: string;
  project_name?: string;
  machine_id?: string;
  machine_name?: string;
  machine_key?: string;
  status?: WeighbridgeMachineStatus;
  location?: string | null;
}

export interface WeighbridgeMachineOut {
  id: number;
  project_id: string;
  project_name: string;
  machine_id: string;
  machine_name: string;
  machine_key: string;
  status: WeighbridgeMachineStatus;
  location?: string | null;
  created_at: string;
  updated_at: string;
}
