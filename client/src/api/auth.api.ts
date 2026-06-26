import apiClient from './client';
import type { ApiResponse, LoginResponse } from '@shared/types';

export async function login(email: string, password: string): Promise<LoginResponse> {
  const { data } = await apiClient.post<ApiResponse<LoginResponse>>('/auth/login', { email, password });
  return data.data;
}
