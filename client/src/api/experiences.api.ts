import apiClient from './client';
import type { ApiResponse, Experience, ExperienceAnalytics, ExperiencePayload, ScanPack } from '@shared/types';

const get = async <T,>(url: string) => (await apiClient.get<ApiResponse<T>>(url)).data.data;

/* ── Public ── */
export const getShowcase = () => get<Experience[]>('/public/showcase');
export const getPublicExperience = (slug: string) => get<Experience>(`/public/experiences/${encodeURIComponent(slug)}`);
/** No ownerId = the universal scanner (every owner's newest published experiences). */
export const getScanPack = (ownerId?: string) => get<ScanPack>(ownerId ? `/public/scan/${encodeURIComponent(ownerId)}` : '/public/scan');

/** Fire-and-forget viewer analytics; survives page unload via sendBeacon. */
export function trackEvent(slug: string, type: 'view' | 'detect', ms = 0) {
  const url = `${apiClient.defaults.baseURL}/public/experiences/${encodeURIComponent(slug)}/events`;
  const body = JSON.stringify({ type, ms });
  if (!navigator.sendBeacon?.(url, body)) {
    fetch(url, { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'application/json' } }).catch(() => {});
  }
}

/* ── Signed-in ── */
export const getMyExperiences = () => get<Experience[]>('/me/experiences');
export const getMyExperience = (id: string) => get<Experience>(`/me/experiences/${id}`);
export const getAnalytics = (id: string) => get<ExperienceAnalytics>(`/me/experiences/${id}/analytics`);
export const getStats = () => get<{ totalExperiences: number; totalViews: number; totalDetections: number; avgDetectionTime: number }>('/me/stats');

export async function createExperience(payload: ExperiencePayload): Promise<Experience> {
  return (await apiClient.post<ApiResponse<Experience>>('/me/experiences', payload)).data.data;
}

export async function updateExperience(id: string, payload: ExperiencePayload): Promise<Experience> {
  return (await apiClient.patch<ApiResponse<Experience>>(`/me/experiences/${id}`, payload)).data.data;
}

export async function deleteExperience(id: string): Promise<void> {
  await apiClient.delete(`/me/experiences/${id}`);
}
