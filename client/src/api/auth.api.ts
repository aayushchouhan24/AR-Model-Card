import apiClient from './client';
import type { ApiResponse, AuthResponse, MeResponse } from '@shared/types';

export async function login(email: string, password: string): Promise<AuthResponse> {
  const { data } = await apiClient.post<ApiResponse<AuthResponse>>('/auth/login', { email, password });
  return data.data;
}

export async function signup(email: string, password: string, name: string): Promise<AuthResponse> {
  const { data } = await apiClient.post<ApiResponse<AuthResponse>>('/auth/signup', { email, password, name });
  return data.data;
}

export async function me(): Promise<MeResponse> {
  const { data } = await apiClient.get<ApiResponse<MeResponse>>('/auth/me');
  return data.data;
}
