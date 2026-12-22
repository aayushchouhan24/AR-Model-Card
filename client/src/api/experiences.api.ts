import apiClient from './client';
import type { ApiResponse, Experience } from '@shared/types';

export async function getPublishedExperiences(): Promise<Experience[]> {
  const { data } = await apiClient.get<ApiResponse<Experience[]>>('/experiences');
  return data.data;
}

export async function getExperienceBySlug(slug: string): Promise<Experience> {
  const { data } = await apiClient.get<ApiResponse<Experience>>(`/experiences/${slug}`);
  return data.data;
}

export async function recordDetection(id: string, duration: number): Promise<void> {
  await apiClient.post(`/experiences/${id}/stats`, { duration });
}

/* ── Admin ── */

export async function getAllExperiences(): Promise<Experience[]> {
  const { data } = await apiClient.get<ApiResponse<Experience[]>>('/admin/experiences');
  return data.data;
}

export async function getExperienceById(id: string): Promise<Experience> {
  const { data } = await apiClient.get<ApiResponse<Experience>>(`/admin/experiences/${id}`);
  return data.data;
}

export async function createExperience(formData: FormData): Promise<Experience> {
  const { data } = await apiClient.post<ApiResponse<Experience>>('/admin/experiences', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.data;
}

export async function updateExperience(id: string, formData: FormData): Promise<Experience> {
  const { data } = await apiClient.put<ApiResponse<Experience>>(`/admin/experiences/${id}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.data;
}

export async function deleteExperience(id: string): Promise<void> {
  await apiClient.delete(`/admin/experiences/${id}`);
}

export async function getStats(): Promise<{ totalExperiences: number; totalDetections: number; avgDetectionTime: number }> {
  const { data } = await apiClient.get<ApiResponse<{ totalExperiences: number; totalDetections: number; avgDetectionTime: number }>>('/admin/stats');
  return data.data;
}
