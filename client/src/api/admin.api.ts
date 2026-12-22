import apiClient from './client';
import type { AdminUser, AdminUserPatch, ApiResponse, Experience } from '@shared/types';

export const listUsers = async (q = '') => (await apiClient.get<ApiResponse<AdminUser[]>>('/admin/users', { params: { q } })).data.data;
export const updateUser = async (id: string, patch: AdminUserPatch) => (await apiClient.patch<ApiResponse<AdminUser>>(`/admin/users/${id}`, patch)).data.data;
export const deleteUser = async (id: string) => { await apiClient.delete(`/admin/users/${id}`); };
export const userExperiences = async (id: string) => (await apiClient.get<ApiResponse<Experience[]>>(`/admin/users/${id}/experiences`)).data.data;
