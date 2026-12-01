import apiClient from './client';
import {
  WeighbridgeMachineCreate,
  WeighbridgeMachineOut,
  WeighbridgeMachineUpdate,
} from '../types/weighbridgeMachines';

export async function listWeighbridgeMachines(projectId?: number): Promise<WeighbridgeMachineOut[]> {
  const { data } = await apiClient.get<WeighbridgeMachineOut[]>('/weighbridge-machines', {
    params: projectId ? { project_id: projectId } : undefined,
  });
  return data;
}

export async function createWeighbridgeMachine(payload: WeighbridgeMachineCreate): Promise<WeighbridgeMachineOut> {
  const { data } = await apiClient.post<WeighbridgeMachineOut>('/weighbridge-machines', payload);
  return data;
}

export async function updateWeighbridgeMachine(
  machineId: number,
  payload: WeighbridgeMachineUpdate,
): Promise<WeighbridgeMachineOut> {
  const { data } = await apiClient.patch<WeighbridgeMachineOut>(`/weighbridge-machines/${machineId}`, payload);
  return data;
}

export async function deleteWeighbridgeMachine(machineId: number): Promise<void> {
  await apiClient.delete(`/weighbridge-machines/${machineId}`);
}
