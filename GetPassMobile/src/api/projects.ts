import apiClient from './client';
import { ProjectOut } from '../types/projects';

export async function listProjects(): Promise<ProjectOut[]> {
  const { data } = await apiClient.get<ProjectOut[]>('/projects');
  return data;
}
